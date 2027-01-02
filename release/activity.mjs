import { files, subjects } from "./study-model.mjs";
import {
  kuwaitDay, kuwaitHour, kuwaitClock, parsePeriod, enumerateDays,
  shiftDay, delta, trafficClass, optedOut,
  METHODOLOGY_VERSION, METHODOLOGY_SINCE, TIMEZONE,
} from "./analytics-core.mjs";
import { studyTitle } from "./seo-titles.mjs";
import { readLibrary } from "./library-index.mjs";
const today = () => kuwaitDay();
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
export async function record(req, env, response, now = Date.now()) {
  if (!enabled(env) || req.method !== "GET" || optedOut(req.headers)) return;
  const url = new URL(req.url),
    p = url.pathname;
  if (url.origin !== "https://kuwaitibooks.com" || p.startsWith("/qr")) return;
  if (p.startsWith("/admin") || p.startsWith("/api/")) return;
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
  const cls = trafficClass(req.headers);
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
  if (!events.length) return;
  const db = env.ACTIVITY_DB,
    when = kuwaitDay(now),
    hour = kuwaitHour(now);
  const stmts = events.map((event) =>
    db
      .prepare(
        `INSERT INTO activity_hourly(day,hour,metric,traffic_class,total) VALUES(?,?,?,?,1)
         ON CONFLICT(day,hour,metric,traffic_class) DO UPDATE SET total=total+1`,
      )
      .bind(when, hour, event, cls),
  );
  // Student-facing daily counters count qualified use only, and honour
  // GPC/DNT. Automated/unclassified traffic stays visible separately in
  // the hourly table and never inflates student metrics (spec 5.1).
  if (cls === "qualified" && !optedOut(req.headers))
    for (const event of events)
      stmts.push(
        db
          .prepare(
            "INSERT INTO usage_daily VALUES(?,?,?,?,?,?,1) ON CONFLICT(day,asset,event) DO UPDATE SET total=total+1",
          )
          .bind(when, file?.slug || "", file?.grade || 0,
            file?.subject || "", file?.track || "", event),
      );
  await db.batch(stmts).catch(async () => {
    // Hourly table may not be migrated yet: keep legacy daily counting.
    if (cls === "qualified" && !optedOut(req.headers))
      await db.batch(
        events.map((event) =>
          db
            .prepare(
              "INSERT INTO usage_daily VALUES(?,?,?,?,?,?,1) ON CONFLICT(day,asset,event) DO UPDATE SET total=total+1",
            )
            .bind(when, file?.slug || "", file?.grade || 0,
              file?.subject || "", file?.track || "", event),
        ),
      );
  });
}
// Daily activity summary. Default period is today only (Kuwait); previous
// days are preserved and only appear through explicit period choices.
// A healthy source with no events reads 0; a missing/unmigrated source or a
// day before coverage reads unavailable, never a fabricated zero.
export async function summary(db, params, now = Date.now()) {
  const period = parsePeriod(params, now);
  const filters = {};
  for (const [k, re] of Object.entries({
    grade: /^(?:[1-9]|1[012])$/,
    track: /^(science|literary|common)$/,
    subject: /^[a-zA-Z0-9-]{1,50}$/,
    semester: /^[12]$/,
  })) {
    const v = params.get(k);
    if (params.getAll(k).length > 1)
      throw new Response(null, { status: 400 });
    if (v) {
      if (!re.test(v)) throw new Response(null, { status: 400 });
      filters[k] = v;
    }
  }
  let from = period.from;
  let coverageStart = null;
  try {
    const cov = await db
      .prepare("SELECT MIN(day) AS first FROM usage_daily")
      .first();
    coverageStart = cov?.first || null;
  } catch {}
  if (period.kind === "all") from = coverageStart || period.to;
  const prev = period.previous;
  const rangeFrom = prev ? prev.from : from;
  let where = "day BETWEEN ? AND ?",
    values = [rangeFrom, period.to];
  for (const k of ["grade", "track", "subject", "semester"]) {
    const v = filters[k];
    if (!v) continue;
    if (k === "semester") {
      if (v !== "1") where += " AND 0";
      continue;
    }
    where += " AND " + k + (k === "track" ? " IN (?,'common')" : "=?");
    values.push(k === "grade" ? Number(v) : v);
  }
  const { results: rows } = await db
    .prepare(
      "SELECT event,sum(IIF(day>=?,total,0)) current,sum(IIF(day<?,total,0)) previous FROM usage_daily WHERE " +
        where +
        " GROUP BY event ORDER BY event",
    )
    .bind(from, from, ...values)
    .all();
  const { results: dailyRows } = await db
    .prepare(
      "SELECT day,event,SUM(total) total FROM usage_daily WHERE " +
        where +
        " AND day>=? GROUP BY day,event ORDER BY day,event",
    )
    .bind(...values, from)
    .all();
  const { results: ranks } = await db
    .prepare(
      "SELECT asset,grade,subject,sum(IIF(event='book_open',total,0)) opens,sum(IIF(event='preview_started',total,0)) reads,sum(IIF(event='download_response_success',total,0)) downloads FROM usage_daily WHERE " +
        where +
        " AND day>=? AND asset<>'' GROUP BY asset ORDER BY opens DESC,downloads DESC,asset LIMIT 20",
    )
    .bind(...values, from)
    .all();
  // Hourly series for a single selected day, plus same-hours-yesterday
  // comparison when hourly coverage actually exists (never estimated).
  let hourly = null;
  const singleDay = from === period.to ? from : null;
  if (singleDay && Object.keys(filters).length === 0) {
    try {
      const { results: covRows } = await db
        .prepare(
          "SELECT day FROM activity_hourly WHERE day IN (?,?) GROUP BY day",
        )
        .bind(singleDay, shiftDay(singleDay, -1))
        .all();
      const { results: withDay } = await db
        .prepare(
          `SELECT day,hour,metric,traffic_class,SUM(total) total FROM activity_hourly
           WHERE day IN (?,?) GROUP BY day,hour,metric,traffic_class`,
        )
        .bind(singleDay, shiftDay(singleDay, -1))
        .all();
      const covered = new Set(covRows.map((r) => r.day));
      const currentHour = kuwaitHour(now);
      const isToday = singleDay === period.today;
      hourly = {
        available: covered.has(singleDay) || singleDay >= METHODOLOGY_SINCE,
        coverage: [...covered],
        hours: Array.from({ length: 24 }, (_, hour) => {
          const cell = { hour, started: !isToday || hour <= currentHour };
          for (const r of withDay)
            if (r.hour === hour) {
              const key =
                (r.day === singleDay ? "" : "prev_") +
                r.metric + "_" + r.traffic_class;
              cell[key] = (cell[key] || 0) + r.total;
            }
          return cell;
        }),
        sameHoursPreviousAvailable: shiftDay(singleDay, -1) > METHODOLOGY_SINCE && covered.has(shiftDay(singleDay, -1)),
      };
    } catch {
      hourly = { available: false, reason: "hourly_not_migrated" };
    }
  }
  if (Object.keys(filters).length) hourly = { available: false, reason: "global_hourly_not_filterable" };
  const days = enumerateDays(from, period.to);
  const dailyMap = new Map(
    days.map((day) => [
      day,
      { day, unavailable: coverageStart ? day < coverageStart : false },
    ]),
  );
  for (const r of dailyRows)
    if (dailyMap.has(r.day)) dailyMap.get(r.day)[r.event] = r.total;
  return {
    from,
    to: period.to,
    period: period.kind,
    includesToday: period.includesToday,
    today: period.today,
    clock: kuwaitClock(now),
    timezone: TIMEZONE,
    methodology: METHODOLOGY_VERSION,
    methodologySince: METHODOLOGY_SINCE,
    legacyNote:
      "القياس الساعي وفصل حركة الروبوتات بدآ خلال يوم " + METHODOLOGY_SINCE + "؛ الأرقام الأقدم مختلطة.",
    coverageStart,
    sourceStatus: "fresh",
    generatedAt: new Date(now).toISOString(),
    previousRange: prev,
    rows: rows.map((r) => {
      const previous = prev && (!coverageStart || prev.from >= coverageStart) ? r.previous : null;
      return {...r, previous, ...delta(r.current, previous)};
    }),
    daily: [...dailyMap.values()],
    hourly,
    filters,
    ranking: ranks.map((r) => {
      const f = files.get(r.asset);
      return {
        title: f ? studyTitle(f, subjects[f.subject]) : subjects[r.subject],
        grade: r.grade,
        subject: r.subject,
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
