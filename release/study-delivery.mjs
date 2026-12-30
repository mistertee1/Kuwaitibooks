import { supplement } from "./study-pages.mjs";
import { files } from "./study-model.mjs";
import { filename as originalFilename } from "./seo-titles.mjs";

// Only this exact release can serve a file. No direct object paths or bucket listing.
const fail = (status, extra = {}) =>
  new Response(null, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      ...extra,
    },
  });
export function rangeFor(header, size) {
  if (header === null) return { offset: 0, length: size };
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const a = Number(m[1]),
    b = Number(m[2]);
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return null;
  const start = m[1] ? a : Math.max(0, size - b);
  const end = m[1] && m[2] ? Math.min(b, size - 1) : size - 1;
  if (start >= size || end < start) return null;
  return { offset: start, length: end - start + 1 };
}
export async function studyRelease(env) {
  const pin = env.STUDY_PIN;
  if (
    !env.STUDY ||
    env.ENVIRONMENT !== "production" ||
    !/^[a-f0-9]{64}$/.test(pin || "")
  )
    return null;
  const obj = await env.STUDY.get("indexes/" + pin + ".json");
  if (!obj || obj.size > 240000) return null;
  const raw = await obj.arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
  if (hash !== pin) return null;
  const manifest = JSON.parse(new TextDecoder().decode(raw));
  if (
    manifest?.release !== "study-s1" ||
    !Array.isArray(manifest.files) ||
    manifest.files.length !== files.size
  )
    return null;
  const map = new Map();
  for (const row of manifest.files) {
    const [slug, size, etag] = row;
    if (
      !files.has(slug) ||
      map.has(slug) ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > 100000000 ||
      !/^[\da-f]{32}$/.test(etag)
    )
      return null;
    map.set(slug, { size, etag });
  }
  return map;
}
export async function deliver(req, env, slug, download, canonical = false) {
  if (!files.has(slug) || new URL(req.url).search) return fail(404);
  if (!["HEAD", "GET"].includes(req.method)) return fail(405);
  try {
    const info = (await studyRelease(env))?.get(slug);
    if (!info) return fail(503);
    const { size: original, etag } = info;
    const footer = supplement(slug, original);
    const size = original + footer.length;
    const header = req.headers.get("Range"),
      range = rangeFor(header, size);
    const object = "releases/s1/" + slug + ".pdf";
    const head = req.method === "HEAD";
    const originalBytes =
      range && !head
        ? Math.max(0, Math.min(range.length, original - range.offset))
        : 0;
    const obj = !originalBytes
      ? await env.STUDY.head(object)
      : await env.STUDY.get(object, {
          onlyIf: { etagMatches: etag },
          ...(header === null
            ? {}
            : { range: { offset: range.offset, length: originalBytes } }),
        });
    if (!obj || obj.size !== original || obj.etag !== etag) return fail(404);
    if (!range) return fail(416, { "Content-Range": "bytes */" + size });
    if (originalBytes && !obj.body) return fail(404);
    const filename = originalFilename(files.get(slug));
    const index =
      canonical &&
      env.ENVIRONMENT === "production" &&
      env.SEO_PUBLIC === "true";
    const headers = {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        (download ? "attachment" : "inline") + '; filename="' + filename + '"',
      "Content-Length": String(range.length),
      "Accept-Ranges": "bytes",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": index ? "index, follow" : "noindex, nofollow, noarchive",
      Link: "<https://kuwaitibooks.com/pdf/" + filename + '>; rel="canonical"',
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; frame-ancestors 'self'; base-uri 'none'",
    };
    if (header !== null)
      headers["Content-Range"] =
        `bytes ${range.offset}-${range.offset + range.length - 1}/${size}`;
    let body = null;
    if (!head) {
      const tail = footer.subarray(
        Math.max(0, range.offset - original),
        Math.max(0, range.offset + range.length - original),
      );
      if (!tail.length) body = obj.body;
      else if (!originalBytes) body = tail;
      else {
        // Keep Content-Length for PDF.js on Workers while streaming through R2.
        const reader = obj.body.getReader();
        const joined = new ReadableStream({
          async pull(controller) {
            const part = await reader.read();
            if (part.done) {
              controller.enqueue(tail);
              controller.close();
            } else controller.enqueue(part.value);
          },
          cancel(reason) {
            return reader.cancel(reason);
          },
        });
        if (typeof FixedLengthStream !== "undefined") {
          const pipe = new FixedLengthStream(range.length);
          // pipeTo propagates failures to the response and cancellation to R2.
          joined.pipeTo(pipe.writable).catch(() => {});
          body = pipe.readable;
        } else body = joined;
      }
    }
    return new Response(body, {
      status: header === null ? 200 : 206,
      headers,
    });
  } catch {
    return fail(503);
  }
}
