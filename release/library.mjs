import { bookTitle } from "./seo-titles.mjs";
import { html } from "./public.mjs";
import { rangeFor } from "./study-delivery.mjs";

const secure = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; script-src 'self'; worker-src 'self'; img-src 'self' data:; font-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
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
const stages = { primary: [1, 2, 3, 4, 5], middle: [6, 7, 8, 9], secondary: [10, 11, 12] };
function selection(rows, grade, query) {
  const stage = query.get("stage") || "";
  const picked = grade || Number(query.get("grade") || 0);
  const subject = query.get("subject") || "";
  const selectedTrack = query.get("track") || "";
  const q = (query.get("q") || "").slice(0, 80).trim();
  const normalize = (s) => s.normalize("NFKC").replace(/[\u064B-\u065F\u0670]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").toLowerCase();
  const found = rows.filter((r) =>
    (!picked || r.grade === picked) &&
    (!Object.hasOwn(stages, stage) || stages[stage].includes(r.grade)) &&
    (!subject || r.subject === subject) &&
    (!selectedTrack || r.track === selectedTrack || r.track === "common") &&
    (!q || normalize(r.title + " " + r.subject + " " + r.grade).includes(normalize(q))));
  return { found, picked, subject, selectedTrack, stage, q };
}
function listing(rows, grade, query) {
  const { found, picked, subject, selectedTrack, stage, q } = selection(rows, grade, query);
  const option = (value, label, selected) => '<option value="' + esc(value) + '"' + (String(value) === String(selected) ? " selected" : "") + '>' + esc(label) + '</option>';
  const subjects = [...new Map(rows.map(r => [r.subject, r.title]))].sort((a,b)=>a[1].localeCompare(b[1],"ar"));
  return '<nav class="crumbs"><a href="/">الرئيسية</a> ‹ <a href="/books/">الكتب المدرسية</a></nav>' +
    '<div class="line"><h1>مكتبة الكتب المدرسية</h1><span>الفصل الدراسي الأول</span></div>' +
    '<p class="blurb">اختر الصف والمادة، واقرأ الكتاب أو نزّله مباشرة.</p><div class="picks"><a class="action" href="/covers/">معرض الأغلفة</a><a class="action" href="/favorites/">المفضلة</a></div>' +
    '<form class="controls book-controls" action="/books/" role="search">' +
    '<label class="search">بحث عن كتاب<input type="search" name="q" maxlength="80" value="' + esc(q) + '" placeholder="ابحث عن المادة"></label>' +
    '<label>المرحلة<select name="stage">' + option("", "كل المراحل", stage) + option("primary", "الابتدائي", stage) + option("middle", "المتوسط", stage) + option("secondary", "الثانوي", stage) + '</select></label>' +
    '<label>الصف<select name="grade">' + option(0, "كل الصفوف", picked) + Array.from({length:12},(_,i)=>option(i+1,"الصف "+ar(i+1),picked)).join("") + '</select></label>' +
    '<label>المسار<select name="track">' + option("", "كل المسارات", selectedTrack) + option("science","علمي",selectedTrack) + option("literary","أدبي",selectedTrack) + option("common","مشترك",selectedTrack) + '</select></label>' +
    '<label>المادة<select name="subject">' + option("", "كل المواد", subject) + subjects.map(([key,title])=>option(key,title,subject)).join("") + '</select></label>' +
    '<button class="reset" type="submit">بحث</button><a class="action" href="/books/">مسح الفلاتر</a></form>' +
    '<p class="summary">' + ar(found.length) + ' كتابًا</p><div class="book-grid">' +
    found.map((r) => {
      const url = "/books/" + r.version + "/";
      return '<section class="course book-card" data-favorite-card="' + url + '"><a class="book-cover" href="' + url + '"><img src="' + url + 'cover" alt="' + esc(r.title) + '" width="160" height="226" loading="lazy"></a>' +
        '<div class="course-head"><h2>' + esc(bookTitle(r)) + '</h2><p>' + desc(r) + '</p><p>نسخة محلولة</p></div><div class="picks">' +
        link(url, "قراءة", "primary") + link(url + "download", "تنزيل") + '<button class="action" data-save-path="' + url + '" aria-pressed="false">أضف للمفضلة</button></div></section>';
    }).join("") + '</div>' + (found.length ? "" : '<p>لم يتم العثور على كتب بهذه الفلاتر.</p>');
}
function reader(r) {
  const url = "/books/" + r.version + "/";
  const back = "/books/grade/" + r.grade + "/";
  return '<nav class="crumbs"><a href="/">الرئيسية</a> ‹ <a id="go-back" href="' + back + '">الكتب المدرسية</a></nav>' +
    '<div class="line"><div><h1>' + esc(bookTitle(r)) + '</h1><p class="blurb">' + desc(r) + '</p></div><div class="picks">' +
    link(url + "download", "تنزيل", "primary") + '<button class="action" data-save-path="' + url + '" aria-pressed="false">أضف للمفضلة</button></div></div>' +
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
  if (p !== "/books" && !p.startsWith("/books/") && p !== "/covers/" && p !== "/favorites/") return null;
  const send = (status, body = null, type = "text/html; charset=utf-8", headers = {}) =>
    new Response(req.method === "HEAD" ? null : body, { status, headers: { ...secure, "Content-Type": type, ...headers } });
  if (u.origin !== "https://kuwaitibooks.com" || !["GET", "HEAD"].includes(req.method)) return send(403);
  if (p === "/books") return send(308, null, "text/plain", { Location: "/books/" });
  const grade = /^\/books\/grade\/([1-9]|1[0-2])\/$/.exec(p);
  const item = /^\/books\/(\d{5,8})\/(preview|download|cover)?$/.exec(p);
  if (p !== "/books/" && p !== "/covers/" && p !== "/favorites/" && !grade && !item) return send(404);
  if (item && u.search) return send(404);
  if (!item && [...u.searchParams.keys()].some((key) => !["q", "stage", "grade", "subject", "track"].includes(key))) return send(404);
  try {
    const rows = await readLibrary(env);
    if (!rows) return send(503);
    if (p === "/covers/") return send(200, html(p, { title: "معرض الأغلفة", main: '<h1>معرض أغلفة الكتب</h1><p>جميع الصفوف · الفصل الأول</p><div class="book-grid">' + rows.map(r=>'<a class="book-cover" href="/books/'+r.version+'/"><img src="/books/'+r.version+'/cover" alt="'+esc(r.title)+'" width="160" height="226" loading="lazy"><span>'+esc(r.title)+' · الصف '+ar(r.grade)+'</span></a>').join("")+'</div>' }));
    if (p === "/favorites/") return send(200, html(p, { title: "المفضلة", main: '<h1>المفضلة</h1><p id="favorite-status" role="status"></p><div id="favorite-notes" class="picks"></div><button id="clear-device" class="action">مسح بيانات القراءة المحلية</button><div hidden id="favorite-data"></div>' + listing(rows, 0, new URLSearchParams()) }));
    if (!item) {
      const index = p === "/books/" && !u.search && env.ENVIRONMENT === "production" && env.SEO_PUBLIC === "true";
      return send(200, html(p, { title: "حلول الكتب المدرسية للمنهج الكويتي الفصل الأول", description: "حلول الكتب المدرسية لجميع الصفوف في الكويت، قراءة وتحميل PDF.", index, main: listing(rows, grade ? Number(grade[1]) : 0, u.searchParams) }), "text/html; charset=utf-8", {"X-Robots-Tag":index?"index, follow":"noindex"});
    }
    const row = rows.find((r) => r.version === Number(item[1]));
    if (!row) return send(404);
    if (item[2]) return asset(req, env, row, item[2], send);
    const title = bookTitle(row);
    const description = title + " وفق المنهج الكويتي للعام " + row.year + "، قراءة مباشرة وتحميل PDF من كويتي بوكس.";
    const index = env.ENVIRONMENT === "production" && env.SEO_PUBLIC === "true";
    return send(200, html(p, { title, description, index, structured: [{"@context":"https://schema.org","@type":"Book",name:title,inLanguage:"ar",numberOfPages:row.pages,url:"https://kuwaitibooks.com"+p}], main: reader(row), script: "/read.js" }), "text/html; charset=utf-8", {"X-Robots-Tag":index?"index, follow":"noindex"});
  } catch {
    return send(503);
  }
}
