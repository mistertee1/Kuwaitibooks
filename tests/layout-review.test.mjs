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
  for (const p of [
    "/",
    "/study/",
    "/study/memo/",
    "/books/?preview=layout",
    "/privacy/?preview=layout",
    "/videos/?preview=layout",
    "/favorites/?preview=layout",
    "/study/memo/12/science/biology/solved/?preview=layout",
  ]) {
    const live = await request(p);
    assert.doesNotMatch(await live.text(), /data-ad-placement|kb-ad-dialog/);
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
