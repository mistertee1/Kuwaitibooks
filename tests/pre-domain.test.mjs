import { test } from "node:test";
import assert from "node:assert/strict";
import { metadata } from "../worker/metadata.ts";
import { local, id } from "./local.mjs";
import { input } from "../worker/common.ts";
test("structured metadata is safe and limited to public fields", () => {
  const origin = "https://library.invalid";
  const book = {
    id,
    title: 'نص <نموذج> "الكتاب" &',
    edition: "الأولى",
    grade: 12,
    semester: 1,
    pages: 3,
    object_key: "private-marker",
  };
  const html = metadata(origin, book);
  assert.doesNotMatch(html, /private-marker|<نموذج>/);
  assert.ok(html.includes("نص &lt;نموذج&gt; &quot;الكتاب&quot; &amp;"));
  const graph = JSON.parse(
    html.split('application/ld+json">')[1].split("</script>")[0],
  )["@graph"];
  assert.equal(graph[0].name, book.title);
  assert.equal(graph[1].itemListElement[1].item, origin + "/books/" + id + "/");
  assert.equal(graph[0].numberOfPages, 3);
  assert.match(metadata(origin), /"@type":"WebSite"/);
});
test("staging rejects management and does not expose indexing or permissive sharing headers", async (t) => {
  const x = await local({ staging: true, seed: false });
  t.after(() => x.mf.dispose());
  for (const path of ["/admin/", "/console/", "/api/v1/admin/overview"]) {
    const denied = await x.mf.dispatchFetch(x.origin + path);
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get("x-robots-tag"), "noindex");
    assert.equal(denied.headers.get("access-control-allow-origin"), null);
  }
  for (const path of [
    "/api/v1/books",
    "/sitemap.xml",
    "/robots.txt",
    "/books/not-listed/",
  ]) {
    const res = await x.mf.dispatchFetch(x.origin + path);
    assert.equal(
      res.headers.get("cross-origin-resource-policy"),
      "same-origin",
    );
    assert.equal(res.headers.get("cross-origin-opener-policy"), "same-origin");
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    assert.match(
      res.headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    assert.doesNotMatch(await res.text(), /application\/ld\+json|<loc>/);
  }
});
test("only bounded JSON objects from the site's own origin are accepted", async () => {
  const origin = "https://library.invalid";
  const call = (body, headers = {}) =>
    input(
      new Request(origin + "/api/v1/reports", {
        method: "POST",
        body,
        headers: {
          origin,
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
          ...headers,
        },
      }),
    );
  assert.deepEqual(await call('{"text":"سليم"}'), { text: "سليم" });
  for (const [body, headers, status] of [
    ["[]", {}, 400],
    ["{}", { "content-length": "1" }, 413],
    ["{}", { "content-encoding": "gzip" }, 415],
    ["{}", { origin: "https://other.invalid" }, 403],
    ["{}", { "content-length": "4097" }, 413],
  ])
    await assert.rejects(call(body, headers), (err) => err.status === status);
});
