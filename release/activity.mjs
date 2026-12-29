import { files, subjects } from "./study-model.mjs";
import { studyTitle } from "./seo-titles.mjs";
import { readLibrary } from "./library-index.mjs";
const day = 86400000,
  date = (t) => new Date(t).toISOString().slice(0, 10);
const today = () => date(Date.now() + 10800000);
export const enabled = (env) =>
  env.ENVIRONMENT === "production" &&
  env.ACTIVITY_ENABLED === "true" &&
  !!env.ACTIVITY_DB;
async function asset(path, env) {
  const m = /^\/(?:study|download|preview)\/(.+?)\/?$/.exec(path);
  if (m && files.has(m[1])) return files.get(m[1]);
  const b = /^\/books\/(\d+)\/(?:preview|download)?$/.exec(path);
  if (b) {
    const book = (await readLibrary(env))?.find(
      (row) => String(row.version) === b[1],
    );
    if (book) return { ...book, slug: "book/" + b[1] };
  }
  return null;
}
export async function record(req, env, response) {
  if (
    !enabled(env) ||
    req.method !== "GET" ||
    /prefetch|prerender/i.test(
      [req.headers.get("Purpose"), req.headers.get("Sec-Purpose")].join(" "),
    ) ||
    /bot\b|crawler|spider/i.test(req.headers.get("User-Agent") || "")
  )
    return;
  const url = new URL(req.url),
    p = url.pathname;
  if (url.origin !== "https://kuwaitibooks.com" || p.startsWith("/qr")) return;
  const html =
    response.status === 200 &&
    response.headers.get("Content-Type")?.startsWith("text/html");
  const download =
    p.startsWith("/download/") || /^\/books\/\d+\/download$/.test(p);
  const preview =
    p.startsWith("/preview/") || /^\/books\/\d+\/preview$/.test(p);
  const range = req.headers.get("Range");
  if ((!html && !download && !preview) || (range && !/^bytes=0-/.test(range)))
    return;
  const file = await asset(p, env),
    events = [];
  if (html) {
    events.push("page_view");
    if (file) events.push("book_open");
  }
  if (download && file) {
    events.push("download_requested");
    if (
      [200, 206].includes(response.status) &&
      response.headers.get("Content-Disposition")?.startsWith("attachment")
    )
      events.push("download_response_success");
  }
  if (preview && file && [200, 206].includes(response.status))
    events.push("preview_started");
  const db = env.ACTIVITY_DB,
    when = today();
  if (events.length)
    await db.batch(
      events.map((event) =>
        db
          .prepare(
            "INSERT INTO usage_daily VALUES(?,?,?,?,?,?,1) ON CONFLICT(day,asset,event) DO UPDATE SET total=total+1",
          )
          .bind(
            when,
            file?.slug || "",
            file?.grade || 0,
            file?.subject || "",
            file?.track || "",
            event,
          ),
      ),
    );
}
export async function summary(db, params) {
  const to = params.get("to") || today(),
    end = Date.parse(to);
  const from =
    params.get("from") || (Number.isFinite(end) ? date(end - 6 * day) : "");
  const start = Date.parse(from);
  if (
    ![from, to].every(
      (s) =>
        /^20\d\d-\d\d-\d\d$/.test(s) &&
        Number.isFinite(Date.parse(s)) &&
        date(Date.parse(s)) === s,
    ) ||
    start > end ||
    end - start > 92 * day
  )
    throw new Response(null, { status: 400 });
  let where = "day BETWEEN ? AND ?",
    values = [date(2 * start - end - day), to];
  for (const k of ["grade", "track", "subject", "semester"]) {
    const v = params.get(k);
    if (!v) continue;
    if (k === "semester") {
      if (v !== "1") where += " AND 0";
      continue;
    }
    where += " AND " + k + (k === "track" ? " IN (?,'common')" : "=?");
    values.push(v);
  }
  const { results: rows } = await db
    .prepare(
      "SELECT event,sum(IIF(day>=?,total,0)) current,sum(IIF(day<?,total,0)) previous FROM usage_daily WHERE " +
        where +
        " GROUP BY event",
    )
    .bind(from, from, ...values)
    .all();
  const { results: ranks } = await db
    .prepare(
      "SELECT asset,grade,subject,sum(IIF(event='book_open',total,0)) opens,sum(IIF(event='preview_started',total,0)) reads,sum(IIF(event='download_response_success',total,0)) downloads FROM usage_daily WHERE " +
        where +
        " AND day>=? AND asset<>'' GROUP BY asset ORDER BY opens DESC,downloads DESC,asset LIMIT 20",
    )
    .bind(...values, from)
    .all();
  return {
    from,
    to,
    rows,
    ranking: ranks.map((r) => {
      const f = files.get(r.asset);
      return {
        title: f ? studyTitle(f, subjects[f.subject]) : subjects[r.subject],
        grade: r.grade,
        version: f ? "مذكرة" : r.asset.slice(5),
        opens: r.opens,
        reads: r.reads,
        downloads: r.downloads,
      };
    }),
  };
}
export async function feedback(req, env) {
  const send = (status) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (
    new URL(req.url).origin !== "https://kuwaitibooks.com" ||
    req.headers.get("Origin") !== "https://kuwaitibooks.com"
  )
    return send(403);
  if (req.method !== "POST") return send(405);
  if (!enabled(env) || !env.REPORT_LIMIT) return send(503);
  if (
    req.headers.get("Content-Type") !== "application/json" ||
    req.headers.has("Content-Encoding") ||
    !(
      +req.headers.get("Content-Length") > 0 &&
      +req.headers.get("Content-Length") <= 1024
    )
  )
    return send(400);
  if (
    !(
      await env.REPORT_LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "unknown",
      })
    ).success
  )
    return send(429);
  const data = await req.json().catch(() => null);
  if (
    !data ||
    typeof data.path !== "string" ||
    !Number.isInteger(data.page) ||
    data.page < 1 ||
    data.page > 5000 ||
    !["مشكلة في العرض", "خطأ في المحتوى"].includes(data.reason)
  )
    return send(400);
  const f = await asset(data.path, env);
  if (!f) return send(404);
  const r = await env.ACTIVITY_DB.prepare(
    "INSERT INTO feedback(asset,page,reason) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM control WHERE key='reports' AND enabled=1)",
  )
    .bind(f.slug, data.page, data.reason)
    .run();
  return send(r.meta.changes ? 204 : 503);
}

export async function reportControl(env) {
  if (!enabled(env) || !env.REPORT_LIMIT) return "";
  try {
    if (
      !(await env.ACTIVITY_DB.prepare(
        "SELECT enabled FROM control WHERE key='reports'",
      ).first("enabled"))
    )
      return "";
    return '<div class="line"><label>سبب البلاغ <select id="reason"><option>مشكلة في العرض</option><option>خطأ في المحتوى</option></select></label><button type="button" class="action" data-feedback>إبلاغ عن الصفحة</button></div>';
  } catch {
    return "";
  }
}
