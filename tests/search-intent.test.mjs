import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { studyMatcher } from "../release/study-query.mjs";
import { files } from "../release/study-model.mjs";
import { studyBuild } from "../scripts/build-study.mjs";
import { filename, subjectPath } from "../release/seo-titles.mjs";
import { gradeDescription } from "../release/search-metadata.mjs";

const items = [...files.values()];
const search = (phrase) => items.filter(studyMatcher(phrase));
test("Arabic and English searches keep the correct grade, edition, model, term and subject", () => {
  for (const [q, key, grade, subject] of [
    ["ملخص كيمياء ١٢ الفصل الاول", "memo", 12, "chemistry"],
    ["مذكرة جيولوجيا للصف الحادي عشر الفصل الاول", "memo", 11, "geology"],
    ["اختبار قصير كيمياء ثاني عشر الفصل الاول", "short-tests", 12, "chemistry"],
    [
      "اختبارات قصيرة كيمياء حادي عشر الفصل الأول",
      "short-tests",
      11,
      "chemistry",
    ],
    ["خرائط ذهنية اجتماعيات سادس", "mind-maps", 6, "kuwait"],
    ["language functions grade 11", "language-functions", 11, "english"],
    ["الصف الثاني الفصل الأول رياضيات", "memo", 2, "math"],
    ["ملخص كتاب العلوم للصف السابع الفصل الأول pdf", "memo", 7, "science"],
  ]) {
    const hits = search(q);
    assert.ok(hits.length, q);
    assert.ok(
      hits.every((x) => x.grade === grade && x.subject === subject),
      q,
    );
    assert.ok(
      hits.some((x) => x.key === key),
      q,
    );
  }
  assert.equal(search("اختبار قصير عربي الفصل الثاني").length, 0);
  assert.equal(
    search("الصف ١").some((x) => x.grade !== 1),
    false,
  );
  for (const [tail, edition] of [
    ["بدون حل", "unsolved"],
    ["غير محلولة", "unsolved"],
    ["مع الحل", "solved"],
    ["محلول", "solved"],
  ]) {
    const results = search("نموذج ٢ أحياء صف ١١ " + tail);
    assert.deepEqual(
      results.map((x) => x.slug),
      ["model-exam/11/science/biology/2-" + edition],
    );
  }
});
test("public inventory has distinct titles, descriptions, canonical URLs and linked data", async () => {
  const source = await studyBuild();
  const site = (
    await import(
      "data:text/javascript;base64," + Buffer.from(source).toString("base64")
    )
  ).default;
  const raw = JSON.stringify({
    release: "study-s1",
    files: items.map((x) => [x.slug, 8, "a".repeat(32)]),
  });
  const env = {
    ENVIRONMENT: "production",
    SEO_PUBLIC: "true",
    STUDY_PIN: createHash("sha256").update(raw).digest("hex"),
    STUDY: {
      get: async () => ({
        size: raw.length,
        arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
      }),
    },
  };
  const root = "https://kuwaitibooks.com";
  const get = (path, opts = env) => site.fetch(new Request(root + path), opts);
  const xml = await (await get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((x) => new URL(x[1]).pathname)
    .filter((p) => !p.startsWith("/pdf/"));
  assert.equal(paths.length, 1857);
  const titles = new Set(),
    descriptions = new Set();
  for (const path of paths) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    const html = await r.text();
    assert.equal(
      (html.match(/<template data-kb-slot="bottom"><\/template>/g) ?? [])
        .length,
      1,
      path,
    );
    assert.doesNotMatch(
      html,
      /data-ad-placement=|adsbygoogle|googlesyndication/,
    );
    const preview = await get(path + "?preview=layout");
    assert.equal(preview.status, 200, path);
    assert.match(preview.headers.get("x-robots-tag"), /noindex/, path);
    const demo = await preview.text();
    assert.match(demo, /name="robots" content="noindex, nofollow"/, path);
    assert.equal(
      (demo.match(/data-ad-placement="bottom"/g) ?? []).length,
      1,
      path,
    );
    assert.ok(
      demo.includes('rel="canonical" href="' + root + path + '"'),
      path,
    );
    if (demo.includes('id="book-view"')) {
      assert.doesNotMatch(
        demo,
        /kb-ad-dialog|data-ad-placement="(top|grid|side)"/,
      );
      assert.ok(
        demo.indexOf('data-ad-placement="bottom"') >
          demo.indexOf('id="reader-info"'),
      );
    }
    if (
      path === "/grades/12/common/arabic" ||
      path === "/grades/12" ||
      path === "/study/memo/"
    ) {
      for (const kind of ["top", "grid", "side", "bottom"])
        assert.equal(demo.split('data-ad-placement="' + kind + '"').length, 2);
    }
    const desc = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(desc && title, path);
    assert.ok(!descriptions.has(desc), "repeated description " + path);
    assert.ok(!titles.has(title), "repeated title " + path);
    titles.add(title);
    descriptions.add(desc);
    assert.ok(
      html.includes('rel="canonical" href="' + root + path + '"'),
      path,
    );
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1, path);
    assert.match(r.headers.get("X-Robots-Tag"), /index, follow/);
    const schema = [
      ...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g),
    ].map((x) => JSON.parse(x[1]));
    if (path === "/") assert.equal(schema[0]["@type"], "WebSite");
    if (path.startsWith("/grades") || path.startsWith("/study/")) {
      const trails = schema.filter((v) => v["@type"] === "BreadcrumbList");
      assert.equal(trails.length, 1, path);
      assert.equal(trails[0].itemListElement.at(-1).item, root + path);
    }
    if (path.startsWith("/grades")) {
      const links = [
        ...html.matchAll(/class="subject-tile" href="([^"]+)"/g),
      ].map((m) => m[1]);
      const grade = Number(path.split("/")[2]);
      const targets = new Set(
        items.filter((v) => !grade || v.grade === grade).map(subjectPath),
      );
      targets.delete(path);
      assert.deepEqual(new Set(links), targets, path);
      const cards = [
        ...html.matchAll(
          /<section class="course resource-card"[^>]*>([\s\S]*?)<\/section>/g,
        ),
      ].map((m) => m[1]);
      const expected = items.filter((v) => subjectPath(v) === path);
      assert.equal(cards.length, expected.length, path);
      cards.forEach((card, i) => {
        const v = expected[i];
        assert.ok(card.includes('href="/study/' + v.slug + '/"'), path);
        assert.ok(
          card.includes('href="/pdf/' + filename(v) + '" download'),
          path,
        );
        assert.equal(
          (card.match(/data-google-vignette="false"/g) || []).length,
          2,
        );
        assert.match(
          card,
          /class="badge"><span class="glyph" aria-hidden="true">.*?<svg/,
        );
        assert.match(card, /<\/span>معاينة<\/a>/);
        assert.match(card, /<\/span>تنزيل<\/a>/);
        assert.ok(!card.includes("undefined"));
        assert.ok(
          v.edition === "single"
            ? !card.includes('class="edition ')
            : card.includes('class="edition ' + v.edition + '"'),
        );
      });
    }
    if (path.includes("/geology")) assert.match(title, /الجيولوجيا/);
    if (path.startsWith("/study/language-functions/"))
      assert.doesNotMatch(title, /وظائف لغوية اللغة/);
  }
  assert.match(gradeDescription("العاشر", []), /لا توجد/);
  for (const path of [
    "/study/?q=a",
    "/study/memo/?grade=12",
    "/study/memo/12/science/biology/solved/?track=science",
  ]) {
    const res = await get(path);
    assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
    assert.doesNotMatch(await res.text(), /application\/ld\+json/);
  }
  for (const path of [
    "/",
    "/study/",
    "/grades/11",
    "/study/mind-maps/6/common/kuwait/single/",
  ]) {
    assert.match(
      (await get(path, { ...env, SEO_PUBLIC: "false" })).headers.get(
        "X-Robots-Tag",
      ),
      /noindex/,
    );
  }
});
