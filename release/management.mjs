import {coverVideo, lessonCover} from "./lesson-cover.mjs";
import { lessons, saveLesson } from "./lesson-store.mjs";
import { admin, authorize, analytics, allowed } from "../worker/admin.ts";
import { enabled, summary } from "./activity.mjs";
import { input } from "../worker/common.ts";
import { subjects } from "./study-model.mjs";
import { qrReport } from "./qr-analytics.mjs";
import {
  labSummary,
  labSettings,
  aiHealth,
  LAB_SETTING_KEYS,
  validSourceId,
} from "./lab-events.mjs";
import { knowledgeInventory,knowledgeReport } from "./lab-knowledge.mjs";
import { toCsv, kuwaitDay } from "./analytics-core.mjs";

// The operator console is a different origin from both the student app and staging.
// Its API is intentionally narrower than the full review/publish workflow.
// Roles follow the spec matrix: aggregates for owner/analyst, knowledge
// review for owner/reviewer, switches and audit for the owner. Access/MFA
// and server-side role checks are never bypassed.
const assets = MANAGEMENT_FILES;
const headers = {
  "Content-Security-Policy":
    "default-src 'none'; base-uri 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'",
  "X-Frame-Options": "DENY",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
function send(status, body = null, type = "text/plain; charset=utf-8", extra = {}) {
  return new Response(body, {
    status,
    headers: { ...headers, "Content-Type": type, ...extra },
  });
}
const json = (data) =>
  send(200, JSON.stringify(data), "application/json; charset=utf-8");

// Action required per route; console assets need any signed-in admin role.
function routeAction(path, method) {
  if (Object.hasOwn(assets, path)) return "overview";
  const map = {
    "/api/v1/admin/overview": "overview",
    "/api/v1/subjects": "overview",
    "/api/v1/admin/analytics": "analytics",
    "/api/v1/admin/analytics/export.csv": "export",
    "/api/v1/admin/lab/analytics": "lab",
    "/api/v1/admin/lab/export.csv": "export",
    "/api/v1/admin/lab/knowledge": "knowledge",
    "/api/v1/admin/lab/health": "lab",
    "/api/v1/admin/lab/settings": method === "POST" ? "lab_settings" : "lab",
    "/api/v1/admin/lab/review": "lab_review",
    "/api/v1/admin/alerts": "alerts",
    "/api/v1/admin/lessons": "settings",
    "/api/v1/admin/catalog": "catalog",
    "/api/v1/admin/reports": "reports",
    "/api/v1/admin/audit": "audit",
    "/api/v1/admin/settings": "settings",
    "/api/v1/admin/qr": "qr",
  };
  return map[path] || null;
}
const ALL_ACTIONS = [
  "analytics", "lab", "knowledge", "alerts", "export", "catalog",
  "reports", "audit", "settings", "qr", "lab_review", "lab_settings",
];

async function alerts(env, db) {
  const out = [];
  const health = await aiHealth(db).catch(() => null);
  if (health && health.status === "unavailable")
    out.push({
      kind: "ai_unavailable", level: "info",
      message: "الذكاء الاصطناعي غير مفعّل؛ التوليد المحلي من المعرفة هو البديل",
    });
  if (health && ["warning", "critical", "exhausted"].includes(health.status))
    out.push({
      kind: "ai_quota", level: health.status === "warning" ? "warning" : "critical",
      message: "حصة الذكاء الاصطناعي اليومية عند " +
        Math.round((health.usageRatio || 0) * 100) + "٪",
    });
  try {
    const today = kuwaitDay();
    const failures = await db
      .prepare(
        `SELECT category,SUM(total) total FROM lab_quality_daily
         WHERE day=? AND result='failure' GROUP BY category`,
      )
      .bind(today)
      .all();
    for (const r of failures.results)
      if (r.total > 0)
        out.push({
          kind: "lab_failure_" + r.category, level: "warning",
          message: "فشل توليد اليوم (" + r.category + "): " + r.total,
        });
    const unknown = await db
      .prepare(
        `SELECT SUM(total) total FROM lab_topic_daily
         WHERE day=? AND lesson_id='unknown' AND metric='generation_requested'`,
      )
      .bind(today)
      .first();
    if (unknown?.total > 0)
      out.push({
        kind: "knowledge_gap", level: "warning",
        message: "طلبات موضوعات غير معروفة اليوم: " + unknown.total,
      });
  } catch {
    out.push({
      kind: "lab_tables_missing", level: "warning",
      message: "جداول قياس المختبر غير مرحّلة بعد؛ أرقام المختبر غير متاحة",
    });
  }
  if (!enabled(env))
    out.push({
      kind: "activity_unlinked", level: "warning",
      message: "عداد نشاط موقع الطلاب غير مرتبط؛ المعروض من سجل الإدارة المحلي",
    });
  return out;
}

export default {
  async fetch(req, env) {
    try {
      const u = new URL(req.url),
        path = u.pathname;
      if (
        env.ENVIRONMENT !== "production" ||
        u.origin !== "https://admin.kuwaitibooks.com" ||
        env.ADMIN_ORIGIN !== u.origin
      )
        return send(403);
      if (path.startsWith("/lesson-cover/")) {
        await authorize(req, env, "settings");
        const video = coverVideo(u);
        if (!video || req.method !== "GET") return send(404);
        const response = await lessonCover(video);
        return send(response.status, response.body, "image/jpeg");
      }
      const action = routeAction(path, req.method);
      if (!action) {
        // Unknown admin actions keep the previous narrow behaviour.
        await authorize(req, env, "overview");
        return send(req.method === "GET" ? 404 : 405);
      }
      const identity = await authorize(req, env, action);
      const db = enabled(env) ? env.ACTIVITY_DB : env.DB;
      const banner = "/api/v1/admin/lessons";
      if (path === banner) {
        if (!enabled(env)) return send(503);
        if (req.method === "GET")
          return json(await lessons(env.ACTIVITY_DB, true));
        if (req.method === "POST")
          return json(await saveLesson(env.ACTIVITY_DB, await input(req)));
        return send(405);
      }
      const settings = "/api/v1/admin/settings";
      const writable = [settings, "/api/v1/admin/lab/settings", "/api/v1/admin/lab/review"];
      if (req.method !== "GET" && !(writable.includes(path) && req.method === "POST"))
        return send(405);
      if (Object.hasOwn(assets, path)) {
        const [mime, content] = assets[path];
        return send(
          200,
          Uint8Array.from(atob(content), (c) => c.charCodeAt(0)),
          mime,
        );
      }
      if (path === "/api/v1/admin/overview") {
        const todayParams = new URLSearchParams({ period: "today" });
        const [activity, lab, alertList] = await Promise.all([
          allowed("analytics", identity.role) && enabled(env)
            ? summary(env.ACTIVITY_DB, todayParams).catch(() => null)
            : null,
          allowed("lab", identity.role) && enabled(env)
            ? labSummary(db, todayParams).catch(() => null) : null,
          allowed("alerts", identity.role) ? alerts(env, db).catch(() => []) : [],
        ]);
        return json({
          role: identity.role,
          actions: ALL_ACTIONS.filter((a) => allowed(a, identity.role)),
          today: {
            activity: activity
              ? { rows: activity.rows, clock: activity.clock, timezone: activity.timezone }
              : null,
            lab: lab?.available
              ? { totals: lab.totals, generated: lab.generated, rates: lab.rates }
              : { available: false },
            alerts: alertList,
            video: { available: false, status: "غير مفعّل" },
            performance: { available: false, status: "غير متاح" },
          },
        });
      }
      if (path === "/api/v1/admin/alerts")
        return json({ alerts: await alerts(env, db) });
      if (path === "/api/v1/admin/lab/analytics")
        return json(await labSummary(db, u.searchParams));
      if (path === "/api/v1/admin/lab/health")
        return json({
          ai: await aiHealth(db),
          settings: (await labSettings(db)).values,
          video: { available: false, status: "غير مفعّل" },
          cost: { available: false, status: "غير متاح" },
        });
      if (path === "/api/v1/admin/lab/knowledge")
        return json(await knowledgeReport(db));
      if (path === "/api/v1/admin/lab/settings") {
        if (req.method === "GET") {
          const s = await labSettings(db);
          return json({ values: s.values, meta: s.meta, available: s.available });
        }
        const data = await input(req);
        if (
          typeof data.key !== "string" ||
          !LAB_SETTING_KEYS.includes(data.key) ||
          typeof data.value !== "string" ||
          typeof data.reason !== "string" ||
          !data.reason.trim() ||
          data.reason.length > 200
        )
          return send(400);
        const valid =
          data.key === "lab_ai_daily_limit"
            ? /^\d{1,7}$/.test(data.value)
            : ["0", "1"].includes(data.value);
        if (!valid) return send(400);
        await db.batch([
          db.prepare(
            `INSERT INTO lab_settings(key,value,version,reason,updated_by,updated_at)
             VALUES(?,?,1,?,?,CURRENT_TIMESTAMP)
             ON CONFLICT(key) DO UPDATE SET value=excluded.value,
               version=lab_settings.version+1, reason=excluded.reason,
               updated_by=excluded.updated_by, updated_at=CURRENT_TIMESTAMP`,
          ).bind(data.key, data.value, data.reason.trim(), identity.actor),
          db.prepare(
            "INSERT INTO control_log(action,target,result) VALUES('lab_settings',?,?)",
          ).bind(data.key, data.value + " · " + data.reason.trim()),
        ]).catch(() => { throw new Response(null, { status: 503 }); });
        return json({ ok: true });
      }
      if (path === "/api/v1/admin/lab/review") {
        const data = await input(req);
        if (
          typeof data.sourceId !== "string" ||
          !validSourceId(data.sourceId) ||
          !["approved", "partial", "reviewing", "missing", "suspended"].includes(data.state) ||
          typeof data.evidence !== "string" ||
          !data.evidence.trim() ||
          data.evidence.length > 300
        )
          return send(400);
        await db.batch([
          db.prepare(
            `INSERT INTO lab_knowledge_review(source_id,state,evidence,reviewer,version,updated_at)
             VALUES(?,?,?,?,1,CURRENT_TIMESTAMP)
             ON CONFLICT(source_id) DO UPDATE SET state=excluded.state,
               evidence=excluded.evidence, reviewer=excluded.reviewer,
               version=lab_knowledge_review.version+1, updated_at=CURRENT_TIMESTAMP`,
          ).bind(data.sourceId, data.state, data.evidence.trim(), identity.actor),
          db.prepare(
            "INSERT INTO control_log(action,target,result) VALUES('lab_review',?,?)",
          ).bind(data.sourceId, data.state),
        ]).catch(() => { throw new Response(null, { status: 503 }); });
        return json({ ok: true });
      }
      if (path === "/api/v1/admin/analytics/export.csv" ||
          path === "/api/v1/admin/lab/export.csv") {
        const isLab = path.includes("/lab/");
        const data = isLab
          ? await labSummary(db, u.searchParams)
          : enabled(env)
            ? await summary(env.ACTIVITY_DB, u.searchParams)
            : null;
        if (!data || data.available === false) return send(503);
        const rows = data.daily.flatMap((d) =>
              d.unavailable ? [[d.day,"unavailable",null]] :
              Object.keys(d).length === 2 ? [[d.day,isLab?"generation_success":"page_view",0]] :
              Object.entries(d)
                .filter(([k]) => !["day", "unavailable"].includes(k))
                .map(([event, total]) => [d.day, event, total]),
            );
        const csv = toCsv(
          isLab ? ["day", "metric", "total"] : ["day", "event", "total"],
          rows,
        );
        return send(200, csv, "text/csv; charset=utf-8", {
          "Content-Disposition":
            'attachment; filename="' +
            (isLab ? "lab-analytics" : "analytics") + '.csv"',
        });
      }
      if (enabled(env)) {
        const adb = env.ACTIVITY_DB;
        if (path === "/api/v1/subjects")
          return json(
            Object.entries({...Object.fromEntries(knowledgeInventory().subjectRows.map(s=>[s.subject,s.name])),...subjects}).map(([subject, subject_name]) => ({
              subject,
              subject_name,
            })),
          );
        if (path === "/api/v1/admin/analytics")
          return json(await summary(adb, u.searchParams));
        if (path === "/api/v1/admin/reports")
          return json(
            (
              await adb
                .prepare(
                  "SELECT asset AS version,page,reason,created FROM feedback ORDER BY rowid DESC LIMIT 100",
                )
                .all()
            ).results,
          );
        if (path === "/api/v1/admin/audit") {
          const list = (
            await adb
              .prepare(
                "SELECT * FROM control_log ORDER BY rowid DESC LIMIT 100",
              )
              .all()
          ).results;
          const past = (
            await env.DB.prepare(
              "SELECT created,action,target,result FROM audit ORDER BY id DESC LIMIT 100",
            ).all()
          ).results;
          return json(
            [...list, ...past]
              .sort((a, b) => b.created.localeCompare(a.created))
              .slice(0, 100),
          );
        }
        if (path === settings) {
          if (req.method === "GET")
            return json([
              {
                key: "reports",
                value: String(
                  !!(await adb
                    .prepare("SELECT enabled FROM control WHERE key='reports'")
                    .first("enabled")),
                ),
              },
            ]);
          const data = await input(req);
          if (typeof data.enabled !== "boolean") return send(400);
          await adb.batch([
            adb
              .prepare("INSERT OR REPLACE INTO control VALUES('reports',?)")
              .bind(Number(data.enabled)),
            adb
              .prepare(
                "INSERT INTO control_log(action,target,result) VALUES('settings','reports',?)",
              )
              .bind(String(data.enabled)),
          ]);
          return json({ ok: true });
        }
      }
      if (path === "/api/v1/subjects")
        return json(
          (
            await env.DB.prepare(
              "SELECT id AS subject,label AS subject_name FROM subjects ORDER BY label",
            ).all()
          ).results,
        );
      if (path === "/api/v1/admin/audit")
        return json(
          (
            await env.DB.prepare(
              "SELECT created,action,target,result FROM audit ORDER BY id DESC LIMIT 100",
            ).all()
          ).results,
        );
      if (path === "/api/v1/admin/reports")
        return json(
          (
            await env.DB.prepare(
              "SELECT version,page,reason,created FROM reports ORDER BY id DESC LIMIT 100",
            ).all()
          ).results,
        );
      if (path === "/api/v1/admin/qr") {
        const days = u.searchParams.get("days") ?? "1";
        if (
          [...u.searchParams.keys()].some((k) => k !== "days") ||
          u.searchParams.getAll("days").length > 1 ||
          !["1", "7", "30", "90"].includes(days)
        )
          return send(400);
        return json(await qrReport(env.QR_DB, Number(days)));
      }
      if (path === "/api/v1/admin/analytics") {
        const result = await analytics(env, u.searchParams);
        return json({ ...(await result.json()), unlinked: true });
      }
      if (path === settings || path === "/api/v1/admin/catalog") {
        const result = await admin(
          req,
          env,
          path === settings ? "settings" : "catalog",
          identity,
        );
        return json(await result.json());
      }
      return send(404);
    } catch (e) {
      return send(
        e instanceof Response && e.status >= 400 && e.status < 500
          ? e.status
          : 503,
      );
    }
  },
};
