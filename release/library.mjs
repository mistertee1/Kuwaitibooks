import { html } from "./public.mjs";
import { rangeFor } from "./study-delivery.mjs";

const secure = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; script-src 'self'; worker-src 'self'; img-src 'self' data:; font-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const ar = (n) => n.toLocaleString("ar-EG", { useGrouping: false });
const esc = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const track = { common: "", science: " · علمي", literary: " · أدبي" };
function validAsset(a, ext) {
  return a &&
    new RegExp("^intake/(trial|hold|manual)/[a-f0-9]{64}\\." + ext + "$").test(a.key) &&
    Number.isSafeInteger(a.bytes) && a.bytes > 0 && a.bytes <= 100000000 &&
    /^[a-f0-9]{32}$/.test(a.etag);
}
export async function readLibrary(env) {
  if (env.ENVIRONMENT !== "production" || !env.LIBRARY || !/^[a-f0-9]{64}$/.test(env.LIBRARY_PIN || "")) return null;
  const obj = await env.LIBRARY.get("releases/index-" + env.LIBRARY_PIN + ".json");
  if (!obj || obj.size > 100000) return null;
  const raw = await obj.arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))]
    .map((n) => n.toString(16).padStart(2, "0")).join("");
  if (hash !== env.LIBRARY_PIN) return null;
  const index = JSON.parse(new TextDecoder().decode(raw));
  if (index.format !== 1 || index.scope !== "books-s1" || !Array.isArray(index.items) || index.items.length !== 119) return null;
  const versions = new Set(), keys = new Set();
  for (const r of index.items) {
    if (!r || !Number.isSafeInteger(r.version) || r.version < 50000 ||
        versions.has(r.version) || !Number.isInteger(r.grade) || r.grade < 1 || r.grade > 12 ||
        !Object.hasOwn(track, r.track) || (r.grade < 11 && r.track !== "common") ||
        typeof r.title !== "string" || !r.title || r.title.length > 100 ||
        !/^[a-z-]{2,32}$/.test(r.subject) || !/^20\d\d-20\d\d$/.test(r.year) ||
        !Number.isSafeInteger(r.pages) || r.pages < 1 ||
        !validAsset(r.book, "pdf") || !validAsset(r.cover, "webp") ||
        keys.has(r.book.key) || keys.has(r.cover.key)) return null;
    versions.add(r.version); keys.add(r.book.key); keys.add(r.cover.key);
  }
  return index.items;
}
const link = (url, text, cls = "") => '<a class="action ' + cls + '" href="' + url + '">' + text + "</a>";
const desc = (r) => "الصف " + ar(r.grade) + track[r.track] + " · " + ar(r.pages) + " صفحة · " + esc(r.year);
function listing(rows, grade) {
  const selected = grade ? rows.filter((r) => r.grade === grade) : rows;
  return '<nav class="crumbs"><a href="/">الرئيسية</a> ‹ <a href="/books/">الكتب المدرسية</a></nav>' +
    '<div class="line"><h1>الكتب المدرسية' + (grade ? " — الصف " + ar(grade) : "") + '</h1><span>الفصل الدراسي الأول</span></div>' +
    '<p class="blurb">اختر الصف والمادة، واقرأ الكتاب أو نزّله مباشرة.</p><div class="picks">' +
    link("/books/", "كل الصفوف", !grade ? "primary" : "") +
    Array.from({ length: 12 }, (_, i) => link("/books/grade/" + (i + 1) + "/", ar(i + 1), grade === i + 1 ? "primary" : "")).join("") +
    '</div><p class="summary">' + ar(selected.length) + ' كتابًا</p><div class="group-list">' +
    selected.map((r) => {
      const url = "/books/" + r.version + "/";
      return '<section class="course"><img src="' + url + 'cover" alt="" width="104" height="146" loading="lazy">' +
        '<div class="course-head"><h2>' + esc(r.title) + '</h2><p>' + desc(r) + '</p><p>نسخة محلولة</p></div><div class="picks">' +
        link(url, "قراءة", "primary") + link(url + "download", "تنزيل") + '</div></section>';
    }).join("") + '</div>';
}
function reader(r) {
  const url = "/books/" + r.version + "/";
  const back = "/books/grade/" + r.grade + "/";
  return '<nav class="crumbs"><a href="/">الرئيسية</a> ‹ <a id="go-back" href="' + back + '">الكتب المدرسية</a></nav>' +
    '<div class="line"><div><h1>' + esc(r.title) + '</h1><p class="blurb">' + desc(r) + '</p></div><div class="picks">' +
    link(url + "download", "تنزيل", "primary") + '</div></div>' +
    '<div class="read-bar"><button id="prev" disabled aria-label="الصفحة السابقة">‹</button><label>صفحة <input id="pn" type="number" min="1" value="1" inputmode="numeric" disabled></label><span id="total"></span><button id="next" disabled aria-label="الصفحة التالية">›</button><button id="plus" aria-label="تكبير">+</button><button id="minus" aria-label="تصغير">−</button></div><div id="book-view"><canvas id="sheet" aria-label="صفحة الكتاب" hidden></canvas></div><p id="reader-info" role="status">جارٍ فتح الملف…</p><div class="line"><a id="source" href="' + url + 'preview">فتح ملف PDF مباشرة</a><a id="return" href="' + back + '">الرجوع إلى الكتب</a></div>';
}
async function asset(req, env, r, kind, send) {
  const cover = kind === "cover", a = cover ? r.cover : r.book;
  const head = req.method === "HEAD";
  const rangeHeader = req.headers.get("Range");
  const range = rangeFor(rangeHeader, a.bytes);
  const obj = head || !range
    ? await env.LIBRARY.head(a.key)
    : await env.LIBRARY.get(a.key, { onlyIf: { etagMatches: a.etag }, ...(rangeHeader === null ? {} : { range }) });
  if (!obj || obj.etag !== a.etag || obj.size !== a.bytes) return send(404);
  if (!range) return send(416, null, "text/plain", { "Content-Range": "bytes */" + a.bytes });
  if (!head && !obj.body) return send(404);
  const headers = { "Content-Length": String(range.length), "Accept-Ranges": "bytes", "Cross-Origin-Resource-Policy": "same-origin" };
  if (!cover) headers["Content-Disposition"] = (kind === "download" ? "attachment" : "inline") + '; filename="kuwaiti-book-' + r.version + '.pdf"';
  if (rangeHeader !== null) headers["Content-Range"] = "bytes " + range.offset + "-" + (range.offset + range.length - 1) + "/" + a.bytes;
  return send(rangeHeader === null ? 200 : 206, head ? null : obj.body, cover ? "image/webp" : "application/pdf", headers);
}
export async function libraryResponse(req, env) {
  const u = new URL(req.url), p = u.pathname;
  if (p !== "/books" && !p.startsWith("/books/")) return null;
  const send = (status, body = null, type = "text/html; charset=utf-8", headers = {}) =>
    new Response(req.method === "HEAD" ? null : body, { status, headers: { ...secure, "Content-Type": type, ...headers } });
  if (u.origin !== "https://kuwaitibooks.com" || !["GET", "HEAD"].includes(req.method)) return send(403);
  if (u.search) return send(404);
  if (p === "/books") return send(308, null, "text/plain", { Location: "/books/" });
  const grade = /^\/books\/grade\/([1-9]|1[0-2])\/$/.exec(p);
  const item = /^\/books\/(\d{5,8})\/(preview|download|cover)?$/.exec(p);
  if (p !== "/books/" && !grade && !item) return send(404);
  try {
    const rows = await readLibrary(env);
    if (!rows) return send(503);
    if (!item) return send(200, html(p, { title: "الكتب المدرسية", main: listing(rows, grade ? Number(grade[1]) : 0) }));
    const row = rows.find((r) => r.version === Number(item[1]));
    if (!row) return send(404);
    if (item[2]) return asset(req, env, row, item[2], send);
    return send(200, html(p, { title: esc(row.title), main: reader(row), script: "/read.js" }));
  } catch {
    return send(503);
  }
}
