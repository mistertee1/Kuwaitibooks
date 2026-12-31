import { test } from "node:test";
import assert from "node:assert/strict";
import { studyBuild } from "../scripts/build-study.mjs";
import { reviewBuild } from "../scripts/build-review.mjs";
test("Review styles are built for staging and ad demos require an explicit URL on the official site", async () => {
  const bundle = await reviewBuild();
  assert.ok(bundle.includes("/review/layout-50.css"));
  const source = await studyBuild();
  const worker = (
    await import(
      "data:text/javascript;base64," + Buffer.from(source).toString("base64")
    )
  ).default;
  const request = (p) =>
    worker.fetch(new Request("https://kuwaitibooks.com" + p), {
      ENVIRONMENT: "production",
      SEO_PUBLIC: "true",
    });
  const demo = await request("/?preview=layout");
  assert.equal(demo.status, 200);
  assert.match(demo.headers.get("x-robots-tag"), /noindex/);
  const html = await demo.text();
  assert.match(html, /id="kb-ad-dialog"/);
  assert.match(html, /name="robots" content="noindex/);
  assert.doesNotMatch(html, /adsbygoogle|googlesyndication/);
  const quiet = [
    "/privacy/",
    "/contact/",
    "/method/",
    "/about/",
    "/terms/",
    "/cookies/",
    "/rights/",
    "/favorites/",
    "/videos/",
    "/videos/1/islamic/",
    "/study/memo/12/science/biology/solved/",
  ];
  for (const p of quiet) {
    const res = await request(p + "?preview=layout");
    assert.equal(res.status, 200, p);
    assert.match(res.headers.get("x-robots-tag"), /noindex/);
    const doc = await res.text();
    assert.deepEqual(
      [...doc.matchAll(/data-ad-placement="([^"]+)"/g)].map((m) => m[1]),
      ["bottom"],
      p,
    );
    assert.doesNotMatch(
      doc,
      /adsbygoogle|googlesyndication|kb-ad-dialog|ad-layout-preview.js/,
    );
    assert.ok(
      doc.indexOf('data-ad-placement="bottom"') >
        doc.lastIndexOf("</a>", doc.indexOf("</main>")),
      p,
    );
  }
  for (const p of [
    "/",
    "/study/",
    "/study/memo/",
    "/grades",
    "/grades/12",
    ...quiet,
  ]) {
    const normal = await request(p);
    const doc = await normal.text();
    assert.equal((doc.match(/data-kb-slot="bottom"/g) || []).length, 1, p);
    assert.doesNotMatch(
      doc,
      /data-ad-placement|kb-ad-dialog|ad-layout-preview.js|adsbygoogle|googlesyndication/,
    );
  }
  for (const p of [
    "/books/?preview=layout",
    "/404/?preview=layout",
    "/admin/?preview=layout",
    "/study/?preview=layout&grade=12",
    "/study/?preview=other",
    "/api/v1/search-visit?preview=layout",
    "/pdf/absent.pdf?preview=layout",
  ]) {
    const res = await request(p);
    assert.doesNotMatch(await res.text(), /data-ad-placement|kb-ad-dialog/);
  }
});

test("Staging layout refuses the private trial even with a legacy binding", async () => {
  const worker = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await reviewBuild()).toString("base64")
    )
  ).default;
  let reads = 0;
  const env = {
    ENVIRONMENT: "staging",
    REVIEW_INDEX: "a".repeat(32),
    REVIEW_BOOKS: {
      get: async () => {
        reads++;
        throw Error("unexpected private read");
      },
    },
  };
  for (const path of [
    "/api/v1/books/kb-example/preview",
    "/api/v1/books/kb-example/download",
    "/api/v1/books/kb-example/cover",
  ]) {
    const res = await worker.fetch(
      new Request("https://preview.invalid" + path),
      env,
      { waitUntil() {} },
    );
    assert.equal(res.status, 404);
  }
  assert.equal(reads, 0);
});
