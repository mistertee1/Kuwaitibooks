// Explicit manual run. No production origin, redirects, credentials or writes.
import assert from "node:assert/strict";
import samples from "../worker/samples.json" with { type: "json" };
import { local } from "../tests/local.mjs";
import { digest, restoreSamples } from "../tests/stage-fixture.mjs";
const url = new URL(process.argv[2]);
assert.match(
  url.origin,
  /^https:\/\/kuwaiti-books-staging\.[a-z0-9-]+\.workers\.dev$/,
);
assert.equal(url.href, url.origin + "/");
async function read(path, status = 200, headers = {}, method = "GET") {
  const response = await fetch(url.origin + path, {
    redirect: "error",
    method,
    headers,
    signal: AbortSignal.timeout(35000),
  });
  assert.equal(response.status, status, path);
  assert.equal(response.headers.get("x-robots-tag"), "noindex");
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.ok(response.headers.get("x-request-id"));
  return response;
}
const start = performance.now();
const home = await read("/");
assert.match(await home.text(), /staging-note/);
assert.match(await (await read("/robots.txt")).text(), /Disallow: \/\s*$/);
assert.doesNotMatch(await (await read("/sitemap.xml")).text(), /<loc>/);
for (const path of ["/admin/", "/console/", "/api/v1/admin/overview"])
  await read(path, 403);
const base = "/api/v1/books";
const data = await (await read(base)).json();
assert.equal(data.more, false);
assert.equal(data.items.length, 4);
assert.doesNotMatch(
  JSON.stringify(data),
  /object_key|sha256|etag|search_key|published\//,
);
for (const [q, version] of [
  ["science", 2],
  ["علوم للصف التاسع", 2],
  ["رياضيات الصف الثاني   عشر الأدبي", 4],
]) {
  const result = await (
    await read(base + "?q=" + encodeURIComponent(q))
  ).json();
  assert.deepEqual(
    result.items.map((row) => row.version),
    [version],
    q,
  );
}
const stage = await local({ seed: false, staging: true });
try {
  await restoreSamples(stage, async (row) => {
    const entry = data.items.find((x) => x.id === row.id);
    assert.ok(
      entry &&
        entry.version === row.version &&
        entry.kind === "demo" &&
        entry.level === null,
    );
    const path = base + "/" + row.id;
    assert.deepEqual(await (await read(path)).json(), entry);
    const pdf = await read(path + "/download?v=" + row.version);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.match(pdf.headers.get("content-disposition"), /^attachment/);
    assert.equal(Number(pdf.headers.get("content-length")), row.bytes);
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    assert.equal(digest(bytes), row.sha256);
    return bytes;
  });
  for (const row of samples) {
    const saved = await stage.mf.dispatchFetch(
      stage.origin + base + "/" + row.id + "/preview?v=" + row.version,
    );
    assert.equal(saved.status, 200);
    assert.equal(digest(new Uint8Array(await saved.arrayBuffer())), row.sha256);
  }
  const sample = samples[2];
  const path = base + "/" + sample.id + "/preview?v=" + sample.version;
  const first = await read(path, 206, { Range: "bytes=0-4" });
  assert.equal(await first.text(), "%PDF-");
  assert.equal(first.headers.get("content-range"), "bytes 0-4/" + sample.bytes);
  const bad = await read(path, 416, { Range: "bytes=" + sample.bytes + "-" });
  assert.equal(bad.headers.get("content-range"), "bytes */" + sample.bytes);
  await read(base + "/" + sample.id + "/preview?v=0", 404);
  await read(path, 200, {}, "HEAD");
  await stage.db
    .prepare("UPDATE versions SET state='withdrawn' WHERE id=?")
    .bind(sample.version)
    .run();
  const gone = await stage.mf.dispatchFetch(stage.origin + path, {
    headers: { range: "bytes=0-4" },
  });
  assert.equal(gone.status, 404);
  assert.equal((await stage.bucket.list()).objects.length, 4);
  console.log(
    "PASS: staging isolation, four SHA-256 downloads, 206/416/404, local restore and withdrawal",
    Math.round(performance.now() - start),
    "ms",
  );
} finally {
  await stage.mf.dispose();
}
