import test from "node:test";
import assert from "node:assert/strict";
import { studyBuild } from "../scripts/build-study.mjs";
import dir from "../student-lab/web/directory.json" with { type: "json" };
import { word, pdf } from "../student-lab/web/export.mjs";
test("Student Lab is an isolated, same-origin editor with a reviewed public directory", async () => {
  const worker = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const get = (p) => worker.fetch(new Request("https://kuwaitibooks.com" + p));
  const home = await (await get("/")).text();
  assert.match(home, /href="\/student-lab\/"/);
  assert.doesNotMatch(home, /lab\.js|lab\.css/);
  const page = await get("/student-lab/");
  assert.equal(page.status, 200);
  assert.match(await page.clone().text(), /lab\.js\?v=adminlab3/);
  assert.equal(page.headers.get("x-robots-tag"), "noindex");
  assert.match(
    page.headers.get("content-security-policy"),
    /connect-src 'self'/,
  );
  const js = await (await get("/student-lab/lab.js")).text();
  assert.doesNotMatch(
    js,
    /canonicalFacts|knowledge-registry|workspace\/|\.pdf\b.{0,5}page|XMLHttpRequest|sendBeacon|localStorage/,
  );
  // Only settings and aggregate lab events use the network; no student data.
  assert.equal((js.match(/fetch\(/g) || []).length, 2);
  assert.match(js, /\/api\/v1\/lab\/settings/);
  assert.match(js, /\/api\/v1\/lab\/events/);
  const dims = js.slice(js.indexOf("lab_open") - 2000, js.indexOf("lab_open"));
  assert.doesNotMatch(dims, /pupil|group|notes|sources/);
  assert.equal(dir.length, 110);
  assert.equal(new Set(dir.map((x) => x.grade)).size, 12);
  assert.equal(dir.flatMap((x) => x.topics).length, 566);
  assert.equal(dir.flatMap((x) => x.topics).flatMap((t) => t[1]).length, 0);
  for (const link of new Set(dir.flatMap((s) => s.links.map((l) => l[1]))))
    assert.equal((await get(link)).status, 200, link);
  for (const path of [
    "knowledge/knowledge-registry.json",
    "knowledge/biology12-knowledge.json",
    "tests/lab.test.ts",
  ])
    assert.notEqual((await get("/student-lab/" + path)).status, 200);
});
test("Client exports escape XML and construct real PDF and DOCX envelopes", async () => {
  const d = word([[{ text: "<name> &" }]], false, "#08665a");
  assert.match(await d.text(), /^PK/);
  assert.match(await d.text(), /&lt;name&gt; &amp;/);
  const f = pdf(2, () => ({
    width: 1,
    height: 1,
    toDataURL: () => "data:image/jpeg;base64,/9j/2Q==",
  }));
  assert.match(await f.text(), /^%PDF-1.4[\s\S]*\/Count 2/);
});
