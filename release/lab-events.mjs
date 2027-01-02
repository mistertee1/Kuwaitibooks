// Student-lab aggregate measurement + feature switches + AI quota guard.
// Privacy contract (spec 6.2/10): only allowlisted aggregate dimensions are
// stored. Student name, handwritten section (e.g. 12/1), free-text topic,
// notes, images, document content, IP and device fingerprints are rejected
// by construction: unknown fields fail validation and are never persisted.
// Generation/export happen locally in the browser, so client-reported lab
// events are labelled estimates; server-provable facts (quota, settings)
// are recorded server-side only.
import {
  kuwaitDay,
  kuwaitHour,
  parsePeriod,
  enumerateDays,
  rate,
  optedOut,
  trafficClass,
  METHODOLOGY_VERSION,
  METHODOLOGY_SINCE,
  TIMEZONE,
} from "./analytics-core.mjs";

import base from "../student-lab/web/directory.json" with { type: "json" };
import { directory } from "../student-lab/web/literary.mjs";
const shipped = directory(base);
const labDirectory = new Map(shipped.map((s) => [s.grade + ":" + s.id, s.topics.length]));

const lessonTitles = new Map(shipped.flatMap(s => s.topics.map((t,i)=>["g"+s.grade+"-"+s.id+"-l"+i,"الصف "+s.grade+" · "+s.name+" · "+t[0]])));
export const validSourceId = (id) => typeof id === "string" && [...labDirectory.keys()].some(k => "g" + k.replace(":", "-") === id);
async function suspendedSources(db) {
  if (!db) return [];
  const {results} = await db.prepare("SELECT source_id FROM lab_knowledge_review WHERE state IN ('suspended','missing')").all();
  return results.map(r => r.source_id).filter(validSourceId);
}

export const LAB_EVENTS = [
  "lab_open",
  "generation_requested",
  "generation_success",
  "generation_failure",
  "regeneration",
  "export_requested",
  "export_ready",
  "export_delivered",
  "export_failure",
  "print_requested",
  "image_replaced",
  "image_default_shown",
  "rating",
];
const DOC_TYPES = ["report", "project", "research"];
const FORMATS = ["pdf", "docx", ""];
const SOURCES = ["knowledge", "cache", "ai", "template", "unsupported", ""];
const FAILURE_KINDS = ["missing_source", "quota", "technical", "quality", ""];
const RATING_REASONS = ["content", "design", "image", "references", "export", ""];
export const LAB_SETTING_KEYS = [
  "lab_enabled",
  "lab_report",
  "lab_project",
  "lab_research",
  "lab_ai",
  "lab_knowledge",
  "lab_export",
  "lab_rating",
  "lab_experimental",
  "lab_ai_daily_limit",
];
const DEFAULT_SETTINGS = {
  lab_enabled: "1",
  lab_report: "1",
  lab_project: "1",
  lab_research: "1",
  lab_ai: "0",
  lab_knowledge: "1",
  lab_export: "1",
  lab_rating: "1",
  lab_experimental: "0",
  lab_ai_daily_limit: "0",
};

export async function labSettings(db) {
  const out = { ...DEFAULT_SETTINGS };
  if (!db) return { values: out, available: false };
  try {
    const { results } = await db
      .prepare("SELECT key,value,version,reason,updated_by,updated_at FROM lab_settings")
      .all();
    const meta = {};
    for (const r of results) {
      if (LAB_SETTING_KEYS.includes(r.key)) {
        out[r.key] = r.value;
        meta[r.key] = {
          version: r.version,
          reason: r.reason,
          updatedBy: r.updated_by,
          updatedAt: r.updated_at,
        };
      }
    }
    return { values: out, meta, available: true };
  } catch {
    // Tables not migrated yet: feature defaults apply, AI stays fail-closed.
    return { values: out, meta: {}, available: false };
  }
}

const bad = (status = 400) => {
  throw new Response(null, { status });
};

// Validate one client event into aggregate dimensions only.
export function validateLabEvent(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) bad();
  const allowed = new Set([
    "event", "op", "draft", "grade", "track", "subject", "semester",
    "documentType", "format", "sourceKind", "failureKind", "lessonId",
    "templateId", "pages", "language", "rating", "ratingReason",
    "hasDefaultImage",
  ]);
  for (const k of Object.keys(data)) if (!allowed.has(k)) bad();
  const e = data.event;
  if (!LAB_EVENTS.includes(e)) bad();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  if (typeof data.op !== "string" || !uuid.test(data.op)) bad();
  if (data.draft !== undefined && (typeof data.draft !== "string" || !uuid.test(data.draft))) bad();
  const grade = data.grade ?? 0;
  if (!Number.isInteger(grade) || grade < 0 || grade > 12) bad();
  const track = data.track ?? "";
  if (!["", "science", "literary", "common"].includes(track)) bad();
  const subject = data.subject ?? "";
  if (typeof subject !== "string" || (subject && !labDirectory.has(grade + ":" + subject))) bad();
  const semester = data.semester ?? 0;
  if (![0, 1, 2].includes(semester)) bad();
  const documentType = data.documentType ?? "";
  if (documentType && !DOC_TYPES.includes(documentType)) bad();
  const format = data.format ?? "";
  if (!FORMATS.includes(format)) bad();
  if (e.startsWith("export_") && !format) bad();
  const sourceKind = data.sourceKind ?? "";
  if (!SOURCES.includes(sourceKind) || sourceKind === "ai") bad();
  const failureKind = data.failureKind ?? "";
  if (!FAILURE_KINDS.includes(failureKind)) bad();
  const lessonId = data.lessonId ?? "unknown";
  if (lessonId !== "unknown") {
    const count = labDirectory.get(grade + ":" + subject);
    const prefix = "g" + grade + "-" + subject + "-l";
    const n = typeof lessonId === "string" && lessonId.startsWith(prefix) ? lessonId.slice(prefix.length) : "";
    if (!/^(?:0|[1-9]\d*)$/.test(n) || count === undefined || Number(n) >= count) bad();
  }
  const templateId = data.templateId ?? "";
  if (!["", "layout-0", "layout-1", "layout-2", "layout-3", "layout-4"].includes(templateId)) bad();
  const pages = data.pages ?? 0;
  if (![0, 1, 2, 3, 5, 10].includes(pages)) bad();
  const language = data.language ?? "";
  if (!["", "ar", "en", "fr"].includes(language)) bad();
  const rating = data.rating ?? "";
  if (!["", "helpful", "unhelpful"].includes(rating)) bad();
  if (e === "rating" && !rating) bad();
  const ratingReason = data.ratingReason ?? "";
  if (!RATING_REASONS.includes(ratingReason)) bad();
  return {
    event: e, op: data.op, draft: data.draft, grade, track, subject,
    semester, documentType, format, sourceKind, failureKind, lessonId,
    templateId, pages, language, rating, ratingReason,
    hasDefaultImage: data.hasDefaultImage === true,
  };
}

async function sha256(text) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Insert a dedupe key; returns true only for the first occurrence.
// Keys are hashes of random operation ids, expire within 7 days, and are
// never linked to a student, account or document.
async function claim(db, key, stage, day, now) {
  const expires = new Date(now + 7 * 86400000).toISOString();
  const r = await db
    .prepare(
      "INSERT INTO lab_event_dedupe(dedupe_key,stage,day,expires_at) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
    )
    .bind(await sha256(key), stage, day, expires)
    .run();
  return r.meta.changes === 1;
}

function bumpLab(db, day, metric, d) {
  return db
    .prepare(
      `INSERT INTO lab_daily(day,metric,grade,track,subject,semester,document_type,format,source_kind,total)
       VALUES(?,?,?,?,?,?,?,?,?,1)
       ON CONFLICT(day,metric,grade,track,subject,semester,document_type,format,source_kind)
       DO UPDATE SET total=total+1`,
    )
    .bind(day, metric, d.grade, d.track, d.subject, d.semester,
      d.documentType, d.format, d.sourceKind);
}

export async function recordLabEvent(db, d, now = Date.now()) {
  const day = kuwaitDay(now);
  // Dedupe repeated clicks/retries of the same operation and stage.
  if (d.op && !(await claim(db, d.op + ":" + d.event, d.event, day, now)))
    return { counted: false, day };
  const stmts = [bumpLab(db, day, d.event, d)];
  if (d.event === "generation_success") {
    if (d.documentType)
      stmts.push(bumpLab(db, day, "generated_" + d.documentType, d));
    if (d.sourceKind === "knowledge" || d.sourceKind === "cache")
      stmts.push(bumpLab(db, day, "generated_local", d));
    if (d.sourceKind === "ai")
      stmts.push(bumpLab(db, day, "generated_ai", d));
    if (d.draft) await claim(db, d.draft + ":draft", "draft", day, now);
    if (d.hasDefaultImage && d.draft &&
        (await claim(db, d.draft + ":image_shown", "image_shown", day, now)))
      stmts.push(bumpLab(db, day, "image_default_shown", d));
  }
  if (d.event === "generation_failure" && d.failureKind)
    stmts.push(
      db.prepare(
        `INSERT INTO lab_quality_daily(day,category,result,total) VALUES(?,?,'failure',1)
         ON CONFLICT(day,category,result) DO UPDATE SET total=total+1`,
      ).bind(day, d.failureKind),
    );
  if (d.event === "rating")
    stmts.push(
      db.prepare(
        `INSERT INTO lab_quality_daily(day,category,result,total) VALUES(?,?,?,1)
         ON CONFLICT(day,category,result) DO UPDATE SET total=total+1`,
      ).bind(day, d.ratingReason || "general", d.rating),
    );
  if (d.lessonId && d.lessonId !== "unknown" ||
      ["generation_requested", "generation_failure"].includes(d.event))
    stmts.push(
      db.prepare(
        `INSERT INTO lab_topic_daily(day,lesson_id,metric,total) VALUES(?,?,?,1)
         ON CONFLICT(day,lesson_id,metric) DO UPDATE SET total=total+1`,
      ).bind(day, d.lessonId || "unknown", d.event),
    );
  if (d.templateId || d.pages || d.event === "image_replaced")
    stmts.push(
      db.prepare(
        `INSERT INTO lab_design_daily(day,template_id,image_action,pages_bucket,metric,total)
         VALUES(?,?,?,?,?,1)
         ON CONFLICT(day,template_id,image_action,pages_bucket,metric)
         DO UPDATE SET total=total+1`,
      ).bind(day, d.templateId,
        d.event === "image_replaced" ? "replaced" : "",
        d.pages ? String(d.pages) : "", d.event),
    );
  stmts.push(
    db.prepare(
      `INSERT INTO activity_hourly(day,hour,metric,traffic_class,total) VALUES(?,?,?,'qualified',1)
       ON CONFLICT(day,hour,metric,traffic_class) DO UPDATE SET total=total+1`,
    ).bind(day, kuwaitHour(now), "lab_" + d.event),
  );
  // Cohort conversion: first ready export of a draft counts once, attributed
  // to the generation day, kept separate from daily activity counters.
  if (d.event === "export_ready" && d.draft) {
    const draftRow = await db
      .prepare("SELECT day FROM lab_event_dedupe WHERE dedupe_key=?")
      .bind(await sha256(d.draft + ":draft"))
      .first();
    if (draftRow && (await claim(db, d.draft + ":conversion", "conversion", draftRow.day, now)))
      stmts.push(bumpLab(db, draftRow.day, "export_conversion_first", d));
  }
  if (d.event === "image_replaced" && d.draft &&
      !(await claim(db, d.draft + ":image_replaced", "image_replaced", day, now)))
    return { counted: false, day };
  await db.batch(stmts);
  // Opportunistic expiry cleanup; failure never fails the student's action.
  await db
    .prepare("DELETE FROM lab_event_dedupe WHERE expires_at<?")
    .bind(new Date(now).toISOString())
    .run()
    .catch(() => {});
  return { counted: true, day };
}

// Public endpoint: same-origin only, allowlisted payload, GPC/DNT honoured,
// server day, rate limited by the existing limiter (IP never stored).
export async function labEventEndpoint(req, env, now = Date.now()) {
  const send = (status) =>
    new Response(null, {
      status,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  const url = new URL(req.url);
  if (req.method !== "POST") return send(405);
  if (
    url.origin !== "https://kuwaitibooks.com" ||
    url.search ||
    req.headers.get("Origin") !== "https://kuwaitibooks.com" ||
    req.headers.get("Sec-Fetch-Site") !== "same-origin"
  )
    return send(403);
  if (optedOut(req.headers)) return send(204); // honoured, nothing stored
  if (trafficClass(req.headers) !== "qualified") return send(204);
  const db = env.ACTIVITY_DB;
  if (env.ENVIRONMENT !== "production" || env.ACTIVITY_ENABLED !== "true" || !db)
    return send(503);
  if (!env.REPORT_LIMIT) return send(503);

  if (
    req.headers.get("Content-Type")?.split(";")[0] !== "application/json" ||
    req.headers.has("Content-Encoding") ||
    !(+req.headers.get("Content-Length") > 0 &&
      +req.headers.get("Content-Length") <= 2048)
  )
    return send(400);
  let data;
  try {
    data = validateLabEvent(await req.json());
  } catch (e) {
    return send(e instanceof Response ? e.status : 400);
  }
  // Rate-limit each allowlisted stage independently. A single generation
  // and two exports can otherwise exhaust the shared ten-request budget.
  if (!(await env.REPORT_LIMIT.limit({
    key:"lab:"+data.event+":"+(req.headers.get("CF-Connecting-IP") || "unknown")
  })).success) return send(429);
  const { values,available } = await labSettings(db);
  if(!available)return send(503);
  if (values.lab_enabled !== "1") return send(503);
  if (data.sourceKind === "knowledge" && (values.lab_knowledge !== "1" || (await suspendedSources(db)).includes("g" + data.grade + "-" + data.subject))) return send(503);
  if (data.documentType && values["lab_" + data.documentType] !== "1")
    return send(503);
  if ((data.event.startsWith("export_") || data.event === "print_requested") && values.lab_export !== "1")
    return send(503);
  if (data.event === "rating" && values.lab_rating !== "1") return send(503);
  try {
    await recordLabEvent(db, data, now);
  } catch {
    return send(503); // analytics failure never blocks generation/export
  }
  return send(204);
}

export async function publicLabSettings(env) {
  const db = env.ACTIVITY_DB;
  const { values } = await labSettings(
    env.ENVIRONMENT === "production" && env.ACTIVITY_ENABLED === "true"
      ? db
      : null,
  );
  const suspended = await suspendedSources(env.ENVIRONMENT === "production" && env.ACTIVITY_ENABLED === "true" ? db : null).catch(() => null);
  return {
    suspended: suspended || [],
    lab: values.lab_enabled === "1",
    report: values.lab_report === "1",
    project: values.lab_project === "1",
    research: values.lab_research === "1",
    ai: false, // no AI provider is connected; never promise availability
    knowledge: values.lab_knowledge === "1" && suspended !== null,
    export: values.lab_export === "1",
    rating: values.lab_rating === "1",
  };
}

// ---- AI quota guard: atomic reservation, fail-closed (spec 8) ----
export async function reserveAiQuota(db, units, now = Date.now()) {
  const day = kuwaitDay(now);
  const { values } = await labSettings(db);
  const limit = Number(values.lab_ai_daily_limit);
  if (!Number.isSafeInteger(units) || units <= 0 || values.lab_ai !== "1" || !Number.isInteger(limit) || limit <= 0)
    return { ok: false, reason: "ai_unavailable", day };
  await db
    .prepare(
      "INSERT INTO lab_ai_budget(cycle_day,approved_limit) VALUES(?,?) ON CONFLICT(cycle_day) DO UPDATE SET approved_limit=excluded.approved_limit",
    )
    .bind(day, limit)
    .run();
  const r = await db
    .prepare(
      `UPDATE lab_ai_budget SET reserved=reserved+?
       WHERE cycle_day=? AND reserved+used+?<=approved_limit`,
    )
    .bind(units, day, units)
    .run();
  if (r.meta.changes !== 1) {
    await db
      .prepare("UPDATE lab_ai_budget SET blocked=blocked+1 WHERE cycle_day=?")
      .bind(day)
      .run()
      .catch(() => {});
    return { ok: false, reason: "quota_exhausted", day };
  }
  return { ok: true, day, units };
}
export async function settleAiQuota(db, day, units, usedUnits) {
  // Unknown outcomes stay reserved (conservative), never auto-refunded.
  if(!Number.isSafeInteger(units)||units<1||!Number.isSafeInteger(usedUnits)||usedUnits<0||usedUnits>units)return;
  await db
    .prepare(
      "UPDATE lab_ai_budget SET reserved=reserved-?,used=used+?,reconciled=1 WHERE cycle_day=? AND reserved>=?",
    )
    .bind(units,usedUnits,day,units)
    .run();
}
export async function aiHealth(db, now = Date.now()) {
  const day = kuwaitDay(now);
  const { values } = await labSettings(db);
  const limit = Number(values.lab_ai_daily_limit) || 0;
  let row = null;
  try {
    row = await db
      .prepare("SELECT * FROM lab_ai_budget WHERE cycle_day=?")
      .bind(day)
      .first();
  } catch {}
  const used = row?.used ?? 0;
  const reserved = row?.reserved ?? 0;
  const ratio = limit > 0 ? (used + reserved) / limit : null;
  return {
    day,
    timezone: TIMEZONE,
    providerConnected: false,
    aiEnabled: values.lab_ai === "1",
    status:
      values.lab_ai !== "1" || limit <= 0
        ? "unavailable"
        : ratio >= 1
          ? "exhausted"
          : ratio >= 0.9
            ? "critical"
            : ratio >= 0.7
              ? "warning"
              : "ok",
    approvedLimit: limit || null,
    used: row ? used : null,
    reserved: row ? reserved : null,
    blocked: row?.blocked ?? null,
    remaining: limit > 0 ? Math.max(0, limit - used - reserved) : null,
    usageRatio: ratio,
    cost: null, // unknown cost is unavailable, never zero
    costStatus: "unavailable",
    latencyP50Ms: null,
    latencyP95Ms: null,
    fallback: "local_knowledge",
  };
}

// ---- Admin lab analytics summary ----
export async function labSummary(db, params, now = Date.now()) {
  const period = parsePeriod(params, now);
  const filters = {};
  for (const [k, re] of Object.entries({
    grade: /^(?:[1-9]|1[012])$/,
    semester: /^[12]$/,
    track: /^(science|literary|common)$/,
    subject: /^[a-zA-Z0-9-]{1,50}$/,
    documentType: /^(report|project|research)$/,
    format: /^(pdf|docx)$/,
    sourceKind: /^(knowledge|cache|ai|template|unsupported)$/,
  })) {
    const v = params.get(k);
    if (params.getAll(k).length > 1) bad();
    if (v) {
      if (!re.test(v)) bad();
      filters[k] = v;
    }
  }
  const col = {
    grade: "grade", semester: "semester", track: "track", subject: "subject",
    documentType: "document_type", format: "format", sourceKind: "source_kind",
  };
  const clauses = ["day BETWEEN ? AND ?"];
  const values = [period.from || "2000-01-01", period.to];
  for (const [k, v] of Object.entries(filters)) {
    clauses.push(col[k] + (k === "track" ? " IN (?,'common')" : "=?"));
    values.push(k === "grade" || k === "semester" ? Number(v) : v);
  }
  const where = clauses.join(" AND ");
  let totals, daily, byGrade, bySubject, topics, designs, quality, byFormat;
  const globalDetails = Object.keys(filters).length === 0;
  try {
    totals = (await db.prepare(
      `SELECT metric,SUM(total) total FROM lab_daily WHERE ${where} GROUP BY metric`,
    ).bind(...values).all()).results;
    daily = (await db.prepare(
      `SELECT day,metric,SUM(total) total FROM lab_daily WHERE ${where} GROUP BY day,metric ORDER BY day`,
    ).bind(...values).all()).results;
    byGrade = (await db.prepare(
      `SELECT grade,metric,SUM(total) total FROM lab_daily WHERE ${where} AND grade>0 GROUP BY grade,metric`,
    ).bind(...values).all()).results;
    bySubject = (await db.prepare(
      `SELECT subject,metric,SUM(total) total FROM lab_daily WHERE ${where} AND subject<>'' GROUP BY subject,metric ORDER BY total DESC LIMIT 60`,
    ).bind(...values).all()).results;
    byFormat = (await db.prepare(`SELECT format,metric,SUM(total) total FROM lab_daily WHERE ${where} AND format IN ('pdf','docx') GROUP BY format,metric`).bind(...values).all()).results;
    topics = globalDetails ? (await db.prepare(
      `SELECT lesson_id,metric,SUM(total) total FROM lab_topic_daily
       WHERE day BETWEEN ? AND ? GROUP BY lesson_id,metric ORDER BY total DESC LIMIT 40`,
    ).bind(values[0], values[1]).all()).results : [];
    designs = globalDetails ? (await db.prepare(
      `SELECT template_id,image_action,pages_bucket,metric,SUM(total) total
       FROM lab_design_daily WHERE day BETWEEN ? AND ?
       GROUP BY template_id,image_action,pages_bucket,metric`,
    ).bind(values[0], values[1]).all()).results : [];
    quality = globalDetails ? (await db.prepare(
      `SELECT category,result,SUM(total) total FROM lab_quality_daily
       WHERE day BETWEEN ? AND ? GROUP BY category,result`,
    ).bind(values[0], values[1]).all()).results : [];
  } catch {
    return {
      available: false, reason: "lab_tables_not_migrated",
      period, timezone: TIMEZONE, methodology: METHODOLOGY_VERSION,
      methodologySince: METHODOLOGY_SINCE,
    };
  }
  const t = Object.fromEntries(totals.map((r) => [r.metric, r.total]));
  const generated =
    (t.generated_report || 0) + (t.generated_project || 0) +
    (t.generated_research || 0);
  const finished =
    (t.generation_success || 0) + (t.generation_failure || 0);
  const start = (await db.prepare("SELECT MIN(day) AS first FROM lab_daily").first()).first;
  const coverageStart = start && start < METHODOLOGY_SINCE ? start : METHODOLOGY_SINCE;
  if (period.kind === "all") period.from = coverageStart;
  const days = enumerateDays(period.from, period.to);
  period.days = days.length;
  const dailyMap = new Map(days.map((day) => [day, { day, unavailable: day < coverageStart }]));
  for (const r of daily)
    if (dailyMap.has(r.day)) dailyMap.get(r.day)[r.metric] = r.total;
  return {
    available: period.to >= coverageStart, coverageStart,
    estimate: true, // local generation/export events are client-reported
    period,
    timezone: TIMEZONE,
    methodology: METHODOLOGY_VERSION,
    methodologySince: METHODOLOGY_SINCE,
    generatedAt: new Date(now).toISOString(),
    totals: t,
    generated,
    rates: {
      generationSuccess: rate(t.generation_success || 0, finished),
      exportConversionCohort: rate(
        t.export_conversion_first || 0, t.generation_success || 0),
      ...Object.fromEntries(["pdf","docx"].map(fmt=>{
        const count = metric => byFormat.find(r=>r.format===fmt && r.metric===metric)?.total || 0;
        const ready = count("export_ready");
        return [fmt+"ExportSuccess", rate(ready,ready+count("export_failure"))];
      })),
      imageReplacement: rate(
        t.image_replaced || 0, t.image_default_shown || 0),
      localShare: rate(t.generated_local || 0, t.generation_success || 0),
    },
    daily: [...dailyMap.values()],
    byGrade, bySubject, topics: topics.map(r=>({...r,title:lessonTitles.get(r.lesson_id)||"موضوع غير محدد"})), designs, quality, byFormat, globalDetails,
    filters,
  };
}
