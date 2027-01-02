import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { studyBuild } from "../scripts/build-study.mjs";
import { files, catalogue } from "../release/study-model.mjs";
import { rangeFor } from "../release/study-delivery.mjs";
const origin = "https://kuwaitibooks.com";
const compiled = await studyBuild();
const site = (
  await import(
    "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
  )
).default;
const get = (path, env = {}, options = {}) =>
  site.fetch(new Request(origin + path, options), env);

test("each directory link resolves to only its own grades, variants and downloads", async () => {
  const front = await (await get("/")).text(),
    dir = await (await get("/study/")).text();
  assert.equal(catalogue.length, 9);
  assert.equal(files.size, 1706);
  assert.equal([...files.values()].filter((i) => i.grade === 12).length, 221);
  assert.equal([...files.values()].filter((i) => i.grade === 11).length, 253);
  for (const [grade, num] of Object.entries({
    1: 108,
    2: 108,
    3: 108,
    4: 108,
    5: 108,
    6: 131,
    7: 129,
    8: 131,
    9: 129,
    10: 172,
  }))
    assert.equal(
      [...files.values()].filter((r) => r.grade === Number(grade)).length,
      num,
    );
  assert.equal(files.has("short-tests/4/common/math/solved"), true);
  assert.equal(files.has("short-tests/4/common/math/unsolved"), true);
  for (const added of [
    "question-bank/4/common/math/solved",
    "model-exam/4/common/math/1-solved",
    "short-tests/5/common/digital/unsolved",
    "short-tests/7/common/digital/solved",
    "model-exam/7/common/science/2-unsolved",
    "terms/7/common/science/single",
    "quick-revision/7/common/science/single",
    "short-tests/7/common/science/solved",
    "short-tests/7/common/science/unsolved",
  ])
    assert.ok(files.has(added), added);
  const seen = new Set();
  for (const { key, label, count } of catalogue) {
    const path = "/study/" + key + "/";
    assert.ok(
      front.includes('href="' + path + '"') &&
        dir.includes('href="' + path + '"'),
    );
    const section = await get(path);
    assert.equal(section.status, 200);
    assert.equal(section.headers.get("x-robots-tag"), "noindex");
    const page = await section.text();
    assert.ok(page.includes("<h1>" + label + "</h1>"));
    const choices = [...page.matchAll(/href="\/download\/([^"]+)"/g)];
    assert.equal(choices.length, count);
    for (const [, slug] of choices) {
      const record = files.get(slug);
      assert.ok(record && !seen.has(slug));
      seen.add(slug);
      assert.equal(record.key, key);
      if (key === "language-functions") assert.equal(record.subject, "english");
      assert.ok(page.includes('href="/study/' + slug + '/"'));
      const read = await (await get("/study/" + slug + "/")).text();
      assert.ok(read.includes('href="/preview/' + slug + '"'));
      assert.ok(read.includes('href="/download/' + slug + '"'));
      assert.doesNotMatch(
        read,
        /bucket|\.pdf"|workers\.dev|etag|STUDY_PIN|private-review|releases\/s1/,
      );
    }
  }
  assert.equal(seen.size, files.size);
  for (const bad of [
    "/study/wrong/",
    "/study/memo/11/science/math/1-solved/",
    "/download/other",
    "/preview/indexes/a",
  ])
    assert.equal((await get(bad)).status, 404);
  for (const bad of ["/admin/", "/api/v1/admin/analytics"])
    assert.equal((await get(bad)).status, 403);
  assert.equal(
    (
      await site.fetch(new Request("https://www.kuwaitibooks.com/study/memo/"))
    ).headers.get("location"),
    origin + "/study/memo/",
  );
});
test("only the pinned release serves PDF bytes and withdrawal closes access", async () => {
  const slug = "memo/12/science/biology/solved",
    etag = "f".repeat(32);
  const bytes = new TextEncoder().encode("%PDF-1.7");
  const json = JSON.stringify({
    release: "study-s1",
    files: [...files.keys()].map((p) => [p, 8, etag]),
  });
  const pin = createHash("sha256").update(json).digest("hex");
  let withdrawn = false,
    changed = false;
  const head = { size: 8, etag };
  const env = {
    ENVIRONMENT: "production",
    STUDY_PIN: pin,
    STUDY: {
      async head() {
        return withdrawn ? null : head;
      },
      async get(key, opt) {
        if (key === "indexes/" + pin + ".json")
          return {
            size: json.length,
            arrayBuffer: async () =>
              new TextEncoder().encode(changed ? "[]" : json).buffer,
          };
        assert.equal(key, "releases/s1/" + slug + ".pdf");
        assert.equal(opt.onlyIf.etagMatches, etag);
        const r = opt.range;
        return withdrawn
          ? null
          : {
              ...head,
              body: r ? bytes.slice(r.offset, r.offset + r.length) : bytes,
            };
      },
    },
  };
  const url = "/preview/" + slug;
  assert.equal((await get(url, {})).status, 503);
  assert.equal(
    (await get(url, { ...env, ENVIRONMENT: "staging" })).status,
    503,
  );
  assert.equal((await get(url + "?a=b", env)).status, 404);
  const r = await get(url, env, { headers: { Range: "bytes=0-4" } });
  assert.equal(r.status, 206);
  assert.equal(await r.text(), "%PDF-");
  assert.equal(r.headers.get("Content-Range"), "bytes 0-4/8");
  assert.match(r.headers.get("Content-Disposition"), /^inline/);
  assert.match(r.headers.get("Cache-Control"), /no-store/);
  assert.equal(r.headers.get("etag"), null);
  assert.equal(
    (await get(url, env, { headers: { Range: "bytes=8-" } })).status,
    416,
  );
  assert.deepEqual(rangeFor("bytes=-3", 8), { offset: 5, length: 3 });
  assert.equal(rangeFor("bytes=0-1,3-4", 8), null);
  const binary = await get("/download/" + slug, env);
  assert.match(binary.headers.get("Content-Disposition"), /^attachment/);
  assert.equal(await binary.text(), "%PDF-1.7");
  assert.equal(await (await get(url, env, { method: "HEAD" })).text(), "");
  withdrawn = true;
  assert.equal((await get(url, env)).status, 404);
  changed = true;
  assert.equal((await get(url, env)).status, 503);
});

test("production study release exposes passive AdSense verification without ad scripts", async () => {
  const r = await get("/", { ENVIRONMENT: "production" });
  const html = await r.text();
  assert.match(
    html,
    /<meta name="google-adsense-account" content="ca-pub-9486087451686381">/,
  );
  assert.doesNotMatch(html, /adsbygoogle|googlesyndication\.com/);
  assert.equal(r.headers.get("x-robots-tag"), "noindex");
  assert.match(r.headers.get("content-security-policy"), /script-src 'self'/);
  const ads = await get("/ads.txt", { ENVIRONMENT: "production" });
  assert.equal(ads.status, 200);
  assert.equal(
    await ads.text(),
    "google.com, pub-9486087451686381, DIRECT, f08c47fec0942fa0\n",
  );
});

test("vignette opt-out protects reading, download and resume links", async () => {
  const slug = "memo/12/science/biology/solved";
  const section = await (await get("/study/memo/")).text();
  for (const url of ["/study/" + slug + "/", "/download/" + slug]) {
    const tag = [...section.matchAll(/<a\b[^>]*>/g)]
      .map((m) => m[0])
      .find((a) => a.includes('href="' + url + '"'));
    assert.ok(tag && tag.includes('data-google-vignette="false"'), url);
  }
  const reader = await (await get("/study/" + slug + "/")).text();
  assert.match(
    reader,
    /<a[^>]*href="\/preview\/memo\/12\/science\/biology\/solved"[^>]*data-google-vignette="false"/,
  );
  const home = await (await get("/")).text();
  assert.match(
    home,
    /<a[^>]*id="resume-link"[^>]*data-google-vignette="false"/,
  );
  assert.doesNotMatch(home, /adsbygoogle|googlesyndication\.com/);
});

test("QR links redirect to allowed destinations without storing personal data", async () => {
  const writes = [];
  const env = {
    ENVIRONMENT: "production",
    QR_ENABLED: "true",
    QR_DB: {
      prepare(sql) {
        return {
          bind(...args) {
            return {
              async run() {
                writes.push({ sql, args });
              },
            };
          },
        };
      },
    },
  };
  const r = await get("/qr/grades/12/science/biology", env);
  assert.equal(r.status, 302);
  assert.equal(
    r.headers.get("location"),
    origin + "/grades/12/science/biology",
  );
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].args.slice(1), [
    "/grades/12/science/biology",
    12,
    "science",
    "biology",
  ]);
  assert.equal((await get("/qr", env, { method: "HEAD" })).status, 302);
  assert.equal((await get("/qr/grades/99/unknown", env)).status, 404);
  assert.equal((await get("/qr?next=https://example.com", env)).status, 404);
  assert.equal((await get("/qr", env, { method: "POST" })).status, 405);
  assert.equal((await get("/qr", {}, {})).status, 302);
  assert.equal(writes.length, 1);
});

test("Ad layout preview stays isolated from live pages and PDF readers", async () => {
  const preview = { ENVIRONMENT: "local", ADS_LAYOUT_PREVIEW: "true" };
  const front = await get("/", preview);
  assert.equal(front.status, 200);
  assert.equal(front.headers.get("x-robots-tag"), "noindex, nofollow");
  const page = await front.text();
  assert.match(page, /data-ad-placement="top"/);
  assert.match(page, /data-ad-placement="bottom"/);
  assert.match(page, /id="kb-ad-dialog"/);
  assert.doesNotMatch(page, /adsbygoogle\.js/);
  const directory = await (await get("/study/memo/", preview)).text();
  assert.match(directory, /data-ad-placement="grid"/);
  assert.match(directory, /data-ad-placement="side"/);
  for (const path of [
    "/study/memo/12/science/biology/solved/",
    "/privacy/",
    "/contact/",
    "/favorites/",
  ]) {
    assert.doesNotMatch(
      await (await get(path, preview)).text(),
      /data-ad-placement=/,
    );
  }
  for (const env of [
    {},
    { ENVIRONMENT: "production", ADS_LAYOUT_PREVIEW: "true" },
    { ...preview, SEO_PUBLIC: "true" },
  ]) {
    assert.doesNotMatch(
      await (await get("/", env)).text(),
      /data-ad-placement=/,
    );
  }
});

test("study routes retain navigation to all five policies and contact", async () => {
  const policyPaths = [
    "/privacy/",
    "/cookies/",
    "/terms/",
    "/rights/",
    "/about/",
  ];
  for (const path of [
    "/",
    "/study/",
    "/study/memo/",
    "/study/memo/12/science/biology/solved/",
    "/favorites/",
    "/videos/",
    ...policyPaths,
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    const markup = await response.text();
    const footer = markup.match(/<footer>[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer);
    for (const href of [...policyPaths, "/contact/"]) {
      assert.ok(footer.includes('href="' + href + '"'), path + " " + href);
      assert.equal((await get(href)).status, 200);
    }
    if (policyPaths.includes(path)) {
      if (path === "/privacy/" || path === "/cookies/") {
        assert.match(markup, /آخر تحديث: <time datetime="2026-12-31">/);
        assert.match(markup, /عبارة البحث/);
      } else {
        assert.match(markup, /آخر تحديث: <time datetime="2026-12-30">/);
      }
    }
  }
});

test("public study pages and policies are indexable and do not expose books", async () => {
  const env = { ENVIRONMENT: "production", SEO_PUBLIC: "true" };
  for (const path of [
    "/",
    "/study/",
    "/study/terms/",
    "/study/terms/12/science/biology/single/",
    "/rights/",
    "/about/",
    "/terms/",
    "/privacy/",
    "/cookies/",
    "/method/",
    "/contact/",
  ]) {
    const res = await get(path, env);
    const text = await res.text();
    assert.equal(res.status, 200, path);
    assert.equal(res.headers.get("x-robots-tag"), "index, follow", path);
    assert.ok(text.includes('name="robots" content="index, follow"'), path);
    assert.ok(!text.includes('href="/books/'));
    if (path.includes("biology")) assert.match(text, /© 2026 شركة كويتي بوكس/);
    if (path === "/rights/") assert.match(text, /75 لسنة 2019/);
  }
  for (const path of ["/favorites/", "/study/?q=x", "/study/terms/?grade=12"])
    assert.match((await get(path, env)).headers.get("x-robots-tag"), /noindex/);
});

test("public pages share fetchable brand icons without opening other assets to indexing", async () => {
  const prod = { ENVIRONMENT: "production", SEO_PUBLIC: "true" };
  const icons = [
    ["/favicon.ico", "image/x-icon", 0],
    ["/favicon-96x96.png", "image/png", 96],
    ["/favicon.png", "image/png", 192],
    ["/apple-touch-icon.png", "image/png", 180],
  ];
  for (const path of [
    "/",
    "/grades",
    "/grades/11",
    "/grades/6",
    "/study/memo/12/common/arabic/solved/",
    "/student-lab/",
    "/favorites/",
    "/study/",
    "/privacy/",
  ]) {
    const page = await get(path, prod);
    assert.equal(page.status, 200, path);
    const html = await page.text();
    const head = html.split("</head>")[0];
    assert.equal(
      head.match(/<link rel="icon" href="([^"]+)"/)?.[1],
      "/favicon.png",
      path,
    );
    for (const [href] of icons)
      assert.ok(head.includes('href="' + href + '"'), path + " " + href);
  }
  for (const [path, mime, size] of icons) {
    const res = await get(path, prod);
    const data = Buffer.from(await res.arrayBuffer());
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), mime);
    assert.equal(res.headers.get("x-robots-tag"), "index, follow");
    if (size) {
      assert.equal(data.toString("hex", 0, 8), "89504e470d0a1a0a");
      assert.equal(data.readUInt32BE(16), size);
      assert.equal(data.readUInt32BE(20), size);
    } else {
      assert.equal(data.toString("hex", 0, 6), "000001000300");
      assert.deepEqual([data[6], data[22], data[38]], [16, 32, 48]);
    }
    const head = await get(path, prod, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), mime);
    assert.equal(await head.text(), "");
    for (const env of [
      {},
      { ...prod, ENVIRONMENT: "staging" },
      { ...prod, SEO_PUBLIC: "false" },
    ])
      assert.equal(
        (await get(path, env)).headers.get("x-robots-tag"),
        "noindex",
      );
    assert.equal(
      (await get(path + "?test=1", prod)).headers.get("x-robots-tag"),
      "noindex",
    );
  }
  assert.equal(
    (await get("/brand/micro.svg", prod)).headers.get("x-robots-tag"),
    "index, follow",
  );
  assert.equal(
    (await get("/brand/horizontal.svg", prod)).headers.get("x-robots-tag"),
    "noindex",
  );
  assert.equal(
    (await get("/favicon.ico", prod, { method: "POST" })).status,
    405,
  );
});

test("Continuous PDF controls and local assets are confined to study readers", async () => {
  const slug = "memo/12/common/arabic/solved";
  const page = await (await get("/study/" + slug + "/")).text();
  for (const id of [
    "pdf-frame",
    "pn",
    "total",
    "pdf-index",
    "find-bar",
    "expand",
    "book-view",
    "pdf-pages",
    "fit",
    "prev",
    "next",
    "plus",
    "minus",
  ])
    assert.equal(page.split('id="' + id + '"').length, 2, id);
  assert.match(page, /href="\/preview\/memo\/12\/common\/arabic\/solved"/);
  assert.ok(page.includes('href="/download/' + slug + '"'));
  const directory = await (await get("/study/memo/")).text();
  for (const file of ["/continuous.js", "/continuous.css"]) {
    assert.ok(page.includes('"' + file + '"'));
    assert.ok(!directory.includes(file));
    const asset = await get(file);
    assert.equal(asset.status, 200);
    assert.match(
      asset.headers.get("content-type"),
      file.endsWith("css") ? /text\/css/ : /text\/javascript/,
    );
    assert.doesNotMatch(await asset.text(), /adsbygoogle|googlesyndication/);
  }
});
