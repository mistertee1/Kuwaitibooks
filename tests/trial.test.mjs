import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { local, pdf } from "./local.mjs";
const hash = (s, algo = "md5") => createHash(algo).update(s).digest("hex");
test("trial is staging-only, pinned, separated and has no storage fields", async (t) => {
  const doc = await pdf(),
    img = Buffer.from("fake WebP"),
    id = "kb-science-12-s1";
  const b = {
    id,
    title: "العلوم",
    grade: 12,
    track: "science",
    subject: "science",
    subject_name: "العلوم",
    version: 50001,
    pages: 3,
    bytes: doc.length,
    year: "2026-2027",
    review: "hold",
    object_key: "hold/" + hash(doc, "sha256") + ".pdf",
    etag: hash(doc),
    cover_key: "hold/" + hash(img, "sha256") + ".webp",
    cover_bytes: img.length,
    cover_etag: hash(img),
  };
  const manifest = JSON.stringify([b]);
  const trialIndex = hash(manifest);
  for (const staging of [true, false]) {
    const { mf, origin } = await local({
      seed: false,
      staging,
      simulateIndexing: !staging,
      trialIndex,
    });
    t.after(() => mf.dispose());
    const bucket = await mf.getR2Bucket("REVIEW_BOOKS");
    const get = (path, headers = {}) =>
      mf.dispatchFetch(origin + "/api/v1/books" + path, { headers });
    const index = "indexes/" + trialIndex + ".json";
    await bucket.put(index, manifest);
    await bucket.put(b.object_key, doc);
    await bucket.put(b.cover_key, img);
    assert.equal((await (await get("")).json()).items.length, 0);
    const reply = await get("?scope=trial&grade=12&track=science");
    assert.equal(reply.status, 200);
    const data = await reply.json();
    assert.equal(data.items.length, staging ? 1 : 0);
    if (!staging) {
      for (const ext of ["", "/cover", "/preview", "/download"])
        assert.equal((await get("/" + id + ext)).status, 404);
      continue;
    }
    assert.equal(data.items[0].review, "hold");
    assert.equal(
      (await (await get("?scope=trial&track=literary")).json()).items.length,
      0,
    );
    for (const row of [data, await (await get("/" + id)).json()])
      assert.doesNotMatch(
        JSON.stringify(row),
        /etag|_key|cover_bytes|hold\/|search_key/,
      );
    const cover = await get("/" + id + "/cover?v=50001");
    assert.equal(cover.headers.get("content-type"), "image/webp");
    assert.equal(await cover.text(), "fake WebP");
    const r = await get("/" + id + "/preview", { range: "bytes=0-4" });
    assert.equal(r.status, 206);
    assert.equal(await r.text(), "%PDF-");
    const full = await get("/" + id + "/download");
    assert.equal(hash(Buffer.from(await full.arrayBuffer())), b.etag);
    await bucket.put(b.cover_key, "broken");
    assert.equal((await get("/" + id + "/cover")).status, 404);
    await bucket.put(b.object_key, "broken");
    assert.equal((await get("/" + id + "/preview")).status, 404);
    await bucket.put(index, "[]");
    assert.equal((await get("?scope=trial")).status, 503);
  }
});
