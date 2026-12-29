import { test } from "node:test";
import assert from "node:assert/strict";
import { publicBuild } from "../scripts/build-public.mjs";
const base = "https://kuwaitibooks.com";
test("public release serves a fixed set of pages and assets with no storage bindings", async () => {
  const script = await publicBuild();
  assert.doesNotMatch(
    script,
    /workers\.dev|REVIEW_INDEX|object_key|ACCESS_AUD|private-review|\.pdf\b/,
  );
  const web = (
    await import(
      "data:text/javascript;base64," + Buffer.from(script).toString("base64")
    )
  ).default;
  const fetch = (p, method = "GET", host = base) =>
    web.fetch(new Request(host + p, { method }));
  for (const path of ["/", "/contact/", "/method/", "/terms/", "/privacy/"]) {
    const r = fetch(path);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("X-Robots-Tag"), "noindex");
    assert.match(
      r.headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    const html = await r.text();
    assert.match(html, /dir="rtl"/);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    for (const [, link] of html.matchAll(/(?:href|src)=["'](\/[^"']*)["']/g)) {
      assert.equal(fetch(link).status, 200);
    }
    assert.equal((await fetch(path, "HEAD").text()).length, 0);
  }
  assert.match(
    await fetch("/contact/").text(),
    /mailto:contact@kuwaitibooks\.com/,
  );
  assert.match(
    await fetch("/").text(),
    /https:\/\/elibrary.moe.edu.kw\/StudentsLibrary/,
  );
  assert.equal(fetch("/", "POST").status, 405);
  assert.equal(fetch("/", "GET", "https://admin.kuwaitibooks.com").status, 403);
  assert.equal(fetch("/", "GET", "https://other.invalid").status, 403);
  for (const path of ["/admin/", "/api/v1/admin/overview", "/console/"])
    assert.equal(fetch(path).status, 403);
  for (const path of [
    "/books/test/",
    "/api/v1/books",
    "/api/v1/books/x/download",
    "/intake/file",
    "/.well-known/staging-check",
  ])
    assert.equal(fetch(path).status, 404);
  assert.equal(
    fetch(
      "/contact/?q=private",
      "GET",
      "https://www.kuwaitibooks.com",
    ).headers.get("Location"),
    base + "/contact/",
  );
  assert.match(await fetch("/robots.txt").text(), /Disallow: \/$/m);
  assert.doesNotMatch(await fetch("/sitemap.xml").text(), /<loc>/);
  for (const path of [
    "/art/kuwait-book-480.webp",
    "/art/kuwait-book-880.webp",
    "/400.woff2",
    "/700.woff2",
  ])
    assert.ok((await fetch(path).arrayBuffer()).byteLength > 10000);
});

test("AdSense ownership uses a passive tag and a plain-text ads.txt", async () => {
  const script = await publicBuild();
  const web = (
    await import(
      "data:text/javascript;base64," + Buffer.from(script).toString("base64")
    )
  ).default;
  const get = (p, method = "GET", host = base) =>
    web.fetch(new Request(host + p, { method }));
  const home = await get("/").text();
  assert.match(
    home,
    /<meta name="google-adsense-account" content="ca-pub-9486087451686381">/,
  );
  assert.doesNotMatch(home, /adsbygoogle|googlesyndication\.com/);
  const ads = get("/ads.txt");
  assert.equal(ads.status, 200);
  assert.match(ads.headers.get("content-type"), /^text\/plain/);
  assert.equal(
    await ads.text(),
    "google.com, pub-9486087451686381, DIRECT, f08c47fec0942fa0\n",
  );
  assert.equal(await get("/ads.txt", "HEAD").text(), "");
  assert.equal(
    get("/ads.txt", "GET", "https://admin.kuwaitibooks.com").status,
    403,
  );
  assert.equal(get("/ads.txt", "POST").status, 405);
  assert.equal(
    get("/ads.txt", "GET", "https://www.kuwaitibooks.com").headers.get(
      "location",
    ),
    base + "/ads.txt",
  );
  for (const path of ["/privacy/", "/cookies/"]) {
    const page = await get(path).text();
    assert.match(page, /Google AdSense/);
    assert.match(page, /https:\/\/myadcenter\.google\.com\//);
    assert.match(page, /https:\/\/optout\.aboutads\.info\//);
    assert.doesNotMatch(page, /adsbygoogle|googlesyndication\.com/);
  }
  assert.match(await get("/privacy/").text(), /حماية الأطفال والطلاب/);
});
