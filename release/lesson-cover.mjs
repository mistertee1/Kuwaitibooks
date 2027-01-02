// Serve only fixed YouTube thumbnail variants. Do not forward the visitor's
// cookies, Access headers, user agent or referrer to the image host.
export function coverVideo(url) {
  if (url.search) return null;
  return /^\/lesson-cover\/([\w-]{11})\.jpg$/.exec(url.pathname)?.[1] || null;
}
export async function lessonCover(video, requestImage = fetch) {
  const unavailable = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  if (!/^[\w-]{11}$/.test(video || "")) return unavailable();
  for (const size of ["maxresdefault", "mqdefault"]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const result = await requestImage(
        "https://i.ytimg.com/vi/" + video + "/" + size + ".jpg",
        {
          redirect: "error",
          signal: controller.signal,
          cf: {
            cacheEverything: true,
            cacheTtlByStatus: { 200: 600, "400-499": 60, "500-599": 0 },
          },
        },
      );
      if (
        result.status !== 200 ||
        result.headers.get("content-type")?.split(";")[0] !== "image/jpeg" ||
        Number(result.headers.get("content-length")) > 2000000
      ) {
        await result.body?.cancel();
        continue;
      }
      const bytes = new Uint8Array(await result.arrayBuffer());
      if (
        bytes.length > 2000000 ||
        bytes[0] !== 255 ||
        bytes[1] !== 216 ||
        bytes[2] !== 255
      )
        continue;
      return new Response(bytes, {
        headers: {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "X-Robots-Tag": "noindex",
          "Cache-Control": "private, max-age=300",
        },
      });
    } catch {
      // Older videos may only have a small widescreen thumbnail.
    } finally {
      clearTimeout(timer);
    }
  }
  return unavailable();
}
