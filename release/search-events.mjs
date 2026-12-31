import { enabled } from "./activity.mjs";
const origin = "https://kuwaitibooks.com";
const day = (time) => new Date(time + 10800000).toISOString().slice(0, 10);
export async function searchEvent(req, env, now = Date.now()) {
  const url = new URL(req.url),
    h = req.headers;
  const response = (status, text = null) =>
    new Response(text, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    });
  if (req.method !== "POST") return response(405);
  if (
    url.origin !== origin ||
    url.search ||
    h.get("Origin") !== origin ||
    h.get("Sec-Fetch-Site") !== "same-origin" ||
    h.get("Sec-GPC") === "1" ||
    h.get("DNT") === "1" ||
    /bot\b|crawler|spider/i.test(h.get("User-Agent") || "")
  )
    return response(403);
  if (!enabled(env) || !env.REPORT_LIMIT) return response(503);
  if (
    h.get("Content-Type") !== "text/plain" ||
    h.has("Content-Encoding") ||
    !["5", "15"].includes(h.get("Content-Length"))
  )
    return response(400);
  const payload = await req.text();
  const entry = payload === "entry";
  const date = entry ? day(now) : payload.slice(5);
  if (
    !entry &&
    (payload !== "read:" + date ||
      ![day(now), day(now - 1800000)].includes(date))
  )
    return response(400);
  // Reuse the existing rate limiter, with an independent key and no IP in D1.
  if (
    !(
      await env.REPORT_LIMIT.limit({
        key: "visit:" + (h.get("CF-Connecting-IP") || "unknown"),
      })
    ).success
  )
    return response(429);
  const db = env.ACTIVITY_DB;
  if (entry) {
    await db
      .prepare(
        "INSERT INTO usage_daily VALUES(?,'',0,'','','search_entry',1) ON CONFLICT(day,asset,event) DO UPDATE SET total=total+1",
      )
      .bind(date)
      .run();
    return response(200, date);
  }
  await db
    .prepare(
      "INSERT INTO usage_daily SELECT day,'',0,'','','search_visible_read',1 FROM usage_daily WHERE day=? AND asset='' AND event='search_entry' AND total>0 ON CONFLICT(day,asset,event) DO UPDATE SET total=total+1 WHERE total < (SELECT total FROM usage_daily WHERE day=? AND asset='' AND event='search_entry')",
    )
    .bind(date, date)
    .run();
  return response(204);
}
