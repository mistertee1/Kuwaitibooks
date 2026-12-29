import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { studyBuild } from "../scripts/build-study.mjs";
const site = (
  await import(
    "data:text/javascript;base64," +
      Buffer.from(await studyBuild()).toString("base64")
  )
).default;
test("all 119 textbooks are available only from the pinned library", async () => {
  const bytes = new TextEncoder().encode("%PDF-1.7");
  const items = Array.from({ length: 119 }, (_, i) => ({
    title: "كتاب",
    approved: true,
    state: "published",
    grade: (i % 12) + 1,
    track: "common",
    subject: "math",
    version: 50001 + i,
    year: "2026-2027",
    pages: 100,
    book: {
      key: "published/books/" + i.toString(16).padStart(64, "0") + ".pdf",
      bytes: 8,
      etag: "f".repeat(32),
    },
    cover: {
      key: "published/books/" + i.toString(16).padStart(64, "0") + ".webp",
      bytes: 8,
      etag: "f".repeat(32),
    },
  }));
  const raw = JSON.stringify({ format: 1, scope: "books-s1", items });
  const pin = createHash("sha256").update(raw).digest("hex");
  const env = {
    ENVIRONMENT: "production",
    LIBRARY_PIN: pin,
    LIBRARY: {
      async head() {
        return { size: 8, etag: "f".repeat(32) };
      },
      async get(key, options) {
        if (key === "releases/index-" + pin + ".json")
          return {
            size: raw.length,
            arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
          };
        assert.ok(items.some((x) => x.book.key === key || x.cover.key === key));
        assert.equal(options.onlyIf.etagMatches, "f".repeat(32));
        const r = options.range;
        return {
          size: 8,
          etag: "f".repeat(32),
          body: r ? bytes.slice(r.offset, r.offset + r.length) : bytes,
        };
      },
    },
  };
  const get = (path, options = {}, e = env) =>
    site.fetch(new Request("https://kuwaitibooks.com" + path, options), e);
  const page = await (await get("/books/")).text();
  assert.equal(
    (page.match(/href="\/books\/\d+\/download"/g) || []).length,
    119,
  );
  assert.doesNotMatch(page, /intake\/|مراجعة يدوية|hold\/|LIBRARY_PIN/);
  for (const tag of ["hold", "manual", "trial"]) {
    const untrusted = structuredClone(items);
    untrusted[0].book.key = untrusted[0].book.key.replace(
      "published/books",
      "intake/" + tag,
    );
    const data = JSON.stringify({
      format: 1,
      scope: "books-s1",
      items: untrusted,
    });
    const testEnv = {
      ...env,
      LIBRARY_PIN: createHash("sha256").update(data).digest("hex"),
      LIBRARY: {
        get: async () => ({
          size: data.length,
          arrayBuffer: async () => new TextEncoder().encode(data).buffer,
        }),
      },
    };
    for (const target of [
      "/books/50000/preview",
      "/books/50000/download",
      "/books/50000/cover",
    ])
      assert.equal((await get(target, {}, testEnv)).status, 503);
  }
  for (const path of ["/books/", "/favorites/", "/covers/"]) {
    const res = await get(path, {}, {});
    assert.equal(res.status, 200);
    assert.doesNotMatch(await res.text(), /href="\/books\/\d+\/download/);
  }
  const home = await (await get("/")).text();
  assert.match(home, /class="landing-hero"/);
  assert.match(home, /href="\/books\/grade\/1\/"/);
  assert.match(home, /href="\/books\/grade\/12\/"/);
  assert.match(home, /href="\/study\/memo\/"/);
  assert.match(home, /action="\/books\/"/);
  for (const stage of ["primary", "middle", "secondary"]) {
    const art = await get("/art/" + stage + ".webp");
    assert.equal(art.status, 200);
    assert.equal(art.headers.get("content-type"), "image/webp");
  }
  const grade = await (await get("/books/?grade=1")).text();
  assert.equal(
    (grade.match(/href="\/books\/\d+\/download"/g) || []).length,
    10,
  );
  const empty = await (await get("/books/?q=missing")).text();
  assert.match(empty, /لم يتم العثور على كتب/);
  const study = await (await get("/study/")).text();
  assert.doesNotMatch(study, /class="book-card"/);
  assert.doesNotMatch(page, /class="tile-list"/);
  assert.equal((await get("/books/50001/preview?q=x")).status, 404);
  assert.match(await (await get("/books/grade/1/")).text(), /الصف ١/);
  assert.equal((await get("/books/50001/")).status, 200);
  const pdf = await get("/books/50001/preview", {
    headers: { Range: "bytes=0-4" },
  });
  assert.equal(pdf.status, 206);
  assert.equal(await pdf.text(), "%PDF-");
  assert.equal(
    (await get("/books/50001/download")).headers.get("content-disposition"),
    'attachment; filename="kuwaiti-book-50001.pdf"',
  );
  assert.equal(
    (await get("/books/50001/preview", { headers: { Range: "bytes=8-" } }))
      .status,
    416,
  );
  assert.equal(
    (await get("/books/50001/cover")).headers.get("content-type"),
    "image/webp",
  );
  assert.equal((await get("/books/99999/preview")).status, 404);
  assert.equal((await get("/books/50001/preview", {}, {})).status, 503);
  assert.equal((await get("/admin/")).status, 403);
  const gallery = await (await get("/covers/")).text();
  assert.equal((gallery.match(/src="\/books\/\d+\/cover"/g) || []).length, 119);
  const favorites = await (await get("/favorites/")).text();
  assert.match(favorites, /id="favorite-status"/);
  assert.match(favorites, /data-save-path="\/books\/50001\/"/);
  const homeExtras = await (await get("/")).text();
  assert.match(homeExtras, /id="resume"/);
  assert.match(homeExtras, /href="\/videos\/"/);
  assert.match(homeExtras, /كل كتبك ومذكراتك في مكان واحد/);
  assert.match(homeExtras, /شنو اللي تدور عليه؟/);
  const videos = await (await get("/videos/")).text();
  assert.match(videos, /لا توجد فيديوهات منشورة حاليًا/);
  assert.match(videos, /href="\/videos\/1\/islamic\/"/);
  assert.equal((await get("/videos/1/islamic/")).status, 200);
  assert.equal((await get("/videos/12/unknown/")).status, 404);
  assert.equal((await get("/student.js")).status, 200);
  for (const path of ["/about/", "/cookies/", "/rights/"]) {
    assert.equal((await get(path)).status, 200);
  }
});
