import { lessons, saveLesson } from "./lesson-store.mjs";
import { admin, authorize, analytics } from "../worker/admin.ts";
import { enabled, summary } from "./activity.mjs";
import { input } from "../worker/common.ts";
import { subjects } from "./study-model.mjs";
import { qrReport } from "./qr-analytics.mjs";

// The operator console is a different origin from both the student app and staging.
// Its API is intentionally narrower than the full review/publish workflow.
const assets = MANAGEMENT_FILES;
const actions = ["analytics", "catalog", "reports", "audit", "settings", "qr"];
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
function send(status, body = null, type = "text/plain; charset=utf-8") {
  return new Response(body, {
    status,
    headers: { ...headers, "Content-Type": type },
  });
}
const json = (data) =>
  send(200, JSON.stringify(data), "application/json; charset=utf-8");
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
      const identity = await authorize(req, env, "overview");
      if (identity.role !== "owner") return send(403);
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
      if (req.method !== "GET" && !(path === settings && req.method === "POST"))
        return send(405);
      if (Object.hasOwn(assets, path)) {
        const [mime, content] = assets[path];
        return send(
          200,
          Uint8Array.from(atob(content), (c) => c.charCodeAt(0)),
          mime,
        );
      }
      if (path === "/api/v1/admin/overview")
        return json({ role: identity.role, actions });
      if (enabled(env)) {
        const db = env.ACTIVITY_DB;
        if (path === "/api/v1/subjects")
          return json(
            Object.entries(subjects).map(([subject, subject_name]) => ({
              subject,
              subject_name,
            })),
          );
        if (path === "/api/v1/admin/analytics")
          return json(await summary(db, u.searchParams));
        if (path === "/api/v1/admin/reports")
          return json(
            (
              await db
                .prepare(
                  "SELECT asset AS version,page,reason FROM feedback ORDER BY rowid DESC LIMIT 100",
                )
                .all()
            ).results,
          );
        if (path === "/api/v1/admin/audit") {
          const list = (
            await db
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
                  !!(await db
                    .prepare("SELECT enabled FROM control WHERE key='reports'")
                    .first("enabled")),
                ),
              },
            ]);
          const data = await input(req);
          if (typeof data.enabled !== "boolean") return send(400);
          await db.batch([
            db
              .prepare("INSERT OR REPLACE INTO control VALUES('reports',?)")
              .bind(Number(data.enabled)),
            db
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
              "SELECT version,page,reason FROM reports ORDER BY id DESC LIMIT 100",
            ).all()
          ).results,
        );
      if (path === "/api/v1/admin/qr") {
        const days = u.searchParams.get("days") ?? "30";
        if (
          [...u.searchParams.keys()].some((k) => k !== "days") ||
          u.searchParams.getAll("days").length > 1 ||
          !["7", "30", "90"].includes(days)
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
