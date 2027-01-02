import { test } from "node:test";
import assert from "node:assert/strict";
import { studyBuild } from "../scripts/build-study.mjs";
import { curriculum } from "../release/curriculum.mjs";
import { createHash } from "node:crypto";
import { files } from "../release/study-model.mjs";
import { filename, subjectPath } from "../release/seo-titles.mjs";
test("120 subject and QR destinations respect the pinned PDF inventory", async () => {
  const s = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const raw = JSON.stringify({
    release: "study-s1",
    files: [...files.keys()].map((k) => [k, 8, "f".repeat(32)]),
  });
  const env = {
    ENVIRONMENT: "production",
    SEO_PUBLIC: "false",
    STUDY_PIN: createHash("sha256").update(raw).digest("hex"),
    STUDY: {
      get: async (k) =>
        k.startsWith("indexes/")
          ? {
              size: raw.length,
              arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
            }
          : { size: 8, etag: "f".repeat(32), body: "%PDF-1.7" },
    },
  };
  const root = "https://kuwaitibooks.com";
  const get = (p, config = env) => s.fetch(new Request(root + p), config);
  const present = new Set([...files.values()].map(subjectPath));
  assert.equal(curriculum.size, 120);
  for (const [p] of curriculum) {
    const r = await get(p);
    assert.equal(r.status, 200);
    const markup = await r.text();
    assert.equal((markup.match(/<h1[> ]/g) || []).length, 1);
    assert.ok(markup.includes(root + p));
    assert.match(markup, /BreadcrumbList/);
    assert.match(markup, /CollectionPage/);
    assert.match(r.headers.get("X-Robots-Tag"), /noindex/);
    const qr = await get("/qr" + p);
    assert.equal(qr.status, 302);
    assert.equal(qr.headers.get("location"), root + p);
    assert.match(qr.headers.get("X-Robots-Tag"), /noindex/);
    assert.equal((await get(p + "/")).status, 308);
  }
  assert.doesNotMatch(await (await get("/sitemap.xml")).text(), /<loc>/);
  assert.match(await (await get("/robots.txt")).text(), /Disallow: \//);
  const sitemap = await (
    await get("/sitemap.xml", { ...env, SEO_PUBLIC: "true" })
  ).text();
  assert.doesNotMatch(
    sitemap,
    /books\/grade|\/books\/|\/favorites\/|\/download\//,
  );
  assert.match(sitemap, /\/rights\//);
  assert.equal(
    new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]))
      .size,
    3563,
  );
  for (const [p] of curriculum)
    assert.equal(sitemap.includes(root + p + "</loc>"), present.has(p));
  for (const item of files.values())
    assert.ok(sitemap.includes(root + "/pdf/" + filename(item) + "</loc>"));
  assert.equal((await get("/pdf/unknown.pdf")).status, 404);
});
