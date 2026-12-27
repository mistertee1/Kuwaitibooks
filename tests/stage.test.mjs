import { test } from "node:test";
import assert from "node:assert/strict";
import { local } from "./local.mjs";
import { restoreSamples, sampleBytes, digest } from "./stage-fixture.mjs";
import samples from "../worker/samples.json" with { type: "json" };
import { execFileSync } from "node:child_process";
import { visible } from "../worker/common.ts";
test("only verified staging samples survive restore, withdrawal and catalogue drift", async (t) => {
  execFileSync(process.execPath, ["scripts/staging-samples.mjs"]);
  const stage = await local({ staging: true, seed: false });
  const { mf, origin, db, bucket } = stage;
  t.after(() => mf.dispose());
  const get = (path, headers = {}, method = "GET") =>
    mf.dispatchFetch(origin + "/api/v1/" + path, { method, headers });
  const rows = async (path = "books") => (await (await get(path)).json()).items;
  await assert.rejects(
    restoreSamples(stage, (r) => {
      const bytes = sampleBytes(r);
      if (r.version === 4) bytes[0] ^= 1;
      return bytes;
    }),
    assert.AssertionError,
  );
  assert.equal((await bucket.list()).objects.length, 0);
  assert.deepEqual(await rows(), []);
  await restoreSamples(stage);
  const books = await rows();
  assert.equal(books.length, 4);
  const { table } = visible({ ENVIRONMENT: "production" });
  assert.equal(
    await db.prepare("SELECT COUNT(*) AS n FROM " + table).first("n"),
    0,
  );
  assert.equal((await rows("search?grade=12&track=literary")).length, 1);
  assert.equal((await rows("books?semester=2")).length, 0);
  for (const [q, expected] of [
    ["science", [2]],
    ["الصف الحادي عشر", []],
    ["عُلوم للصف التاسع", [2]],
    ["الفيزياء للصف ١٢ الفصل الأول", [3]],
    ["رياضيات الصف الثاني   عشر الأدبي", [4]],
    ["رياضيات للصف الخامس للفصل الأوّل", [1]],
    ["رياضيات الصف ۱۲ أدبي", [4]],
    ["العلوم الفصل الثاني", []],
    ["العلوم الصف التاسع الفصل 12", []],
  ]) {
    const found = await rows("search?q=" + encodeURIComponent(q));
    assert.deepEqual(
      found.map((x) => x.version),
      expected,
      q,
    );
  }
  const ids = [
    ...Array.from({ length: 99 }, (_, i) => "fake-" + i),
    samples[1].id,
  ];
  assert.equal(
    (await rows("books?grade=9&stage=middle&ids=" + ids.join(","))).length,
    1,
  );
  for (const query of [
    "page=1.0",
    "page=1e2",
    "page=1&page=2",
    "grade=9&grade=12",
    "ids=" + ids.join(",") + ",extra",
  ])
    assert.equal((await get("books?" + query)).status, 400, query);
  for (const r of samples) {
    const url = "books/" + r.id;
    const meta = await (await get(url)).json();
    assert.deepEqual(
      meta,
      books.find((b) => b.id === r.id),
    );
    assert.equal(meta.level, null);
    assert.equal(meta.kind, "demo");
    assert.doesNotMatch(
      JSON.stringify(meta),
      /object_key|published\/|sha256|etag|search_key|state/,
    );
    const body = await get(url + "/download?v=" + r.version);
    assert.equal(body.status, 200);
    assert.equal(digest(new Uint8Array(await body.arrayBuffer())), r.sha256);
    assert.equal(
      (await get(url + "/preview", { Range: "bytes=-5" })).status,
      206,
    );
    assert.equal(
      (await get(url + "/preview", { Range: "bytes=" + r.bytes + "-" })).status,
      416,
    );
  }
  // Simulate decisions newer than the snapshot without touching the source.
  await db.exec("UPDATE versions SET state='withdrawn' WHERE id=1");
  await db.exec(
    "UPDATE inventory SET sha256=lower(hex(randomblob(32))) WHERE id=2",
  );
  await db.exec("UPDATE books SET kind='student' WHERE course=3");
  assert.deepEqual(
    (await rows()).map((x) => x.id),
    [samples[3].id],
  );
  assert.deepEqual(
    (await (await get("subjects")).json()).map((x) => x.subject),
    ["math"],
  );
  for (const r of samples.slice(0, 3)) {
    for (const [path, method] of [
      ["", "GET"],
      ["/preview", "HEAD"],
      ["/download", "GET"],
    ]) {
      const res = await get(
        "books/" + r.id + path,
        { Range: "bytes=0-3" },
        method,
      );
      assert.equal(res.status, 404);
      assert.match(res.headers.get("cache-control"), /no-store/);
    }
  }
  assert.equal((await bucket.list()).objects.length, 4);
});
