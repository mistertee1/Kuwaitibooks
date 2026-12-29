export const track = { common: "", science: " · علمي", literary: " · أدبي" };
function validAsset(a, ext) {
  return a &&
    new RegExp("^published/books/[a-f0-9]{64}\\." + ext + "$").test(a.key) &&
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
  if (index.format !== 1 || index.scope !== "books-s1" || !Array.isArray(index.items) || index.items.length < 1 || index.items.length > 119) return null;
  const versions = new Set(), keys = new Set();
  for (const r of index.items) {
    if (!r || r.approved !== true || r.state !== "published" || !Number.isSafeInteger(r.version) || r.version < 50000 ||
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
