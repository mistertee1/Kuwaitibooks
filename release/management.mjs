import { admin, authorize, analytics } from "../worker/admin.ts";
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
        if ([...u.searchParams.keys()].some(k=>k!=="days")||u.searchParams.getAll("days").length>1||!["7", "30", "90"].includes(days)) return send(400);
        return json(await qrReport(env.QR_DB, Number(days)));
      }
      if (path === "/api/v1/admin/analytics") {
        const result = await analytics(env, u.searchParams);
        return json(await result.json());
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
