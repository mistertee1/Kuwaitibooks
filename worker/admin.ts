import { createRemoteJWKSet, jwtVerify } from "jose";
import { fail, input, json, filters, type Env } from "./common.ts";
import { sync } from "./storage.ts";
const policy: Record<string, string[]> = {
  overview: ["owner", "analyst", "publisher", "reviewer", "catalog", "support"],
  analytics: ["owner", "analyst"],
  catalog: ["catalog", "owner", "reviewer", "publisher"],
  sync: ["owner", "catalog"],
  review: ["reviewer"],
  approve: ["reviewer"],
  publish: ["publisher"],
  withdraw: ["publisher", "owner"],
  reports: ["support", "owner"],
  settings: ["owner"],
  audit: ["owner"],
  // Aggregate lab/activity views: owner + analyst (read-only).
  lab: ["owner", "analyst"],
  knowledge: ["owner", "analyst", "reviewer", "catalog"],
  alerts: ["owner", "analyst", "support"],
  export: ["owner", "analyst"],
  qr: ["owner", "analyst"],
  // Knowledge review decisions and lab switches stay narrowly held.
  lab_review: ["owner", "reviewer"],
  lab_settings: ["owner"],
};
export function allowed(action: string, role: string) {
  return Object.hasOwn(policy, action) && policy[action].includes(role);
}
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
export async function authorize(req: Request, env: Env, action: string) {
  const issuer = env.ACCESS_ISSUER,
    token = req.headers.get("Cf-Access-Jwt-Assertion");
  if (
    !issuer ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
    !env.ACCESS_AUD ||
    !token ||
    env.ADMIN_ORIGIN !== new URL(req.url).origin
  )
    fail(403);
  jwks ??= createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
  const { payload } = await jwtVerify(token, jwks, {
    algorithms: ["RS256"],
    issuer,
    audience: env.ACCESS_AUD,
    requiredClaims: ["sub", "exp", "iat"],
  }).catch(() => fail(403));
  if (
    typeof payload.sub !== "string" ||
    !payload.sub.trim() ||
    typeof payload.iat !== "number" ||
    payload.iat > Math.floor(Date.now() / 1000) + 60
  )
    fail(403);
  const row = await env.DB.prepare(
    "SELECT role FROM admins WHERE subject=? AND active=1",
  )
    .bind(payload.sub)
    .first<{ role: string }>();
  if (!row || !allowed(action, row.role)) fail(403);
  return { actor: payload.sub, role: row.role };
}
export async function analytics(env: Env, p: URLSearchParams) {
  const { clauses, values } = filters(p, "c.");
  const day = 86400000;
  const today = new Date(Date.now() + 10800000).toISOString().slice(0, 10);
  const period = p.get("period");
  if (period && !["today", "yesterday", "7d", "30d", "custom"].includes(period))
    fail();
  if (period && period !== "custom" && (p.get("from") || p.get("to"))) fail();
  const shift = (d: string, n: number) =>
    new Date(Date.parse(d) + n * day).toISOString().slice(0, 10);
  const to = period === "yesterday" ? shift(today, -1) : p.get("to") || today;
  const from =
    period === "7d"
      ? shift(today, -6)
      : period === "30d"
        ? shift(today, -29)
        : p.get("from") || to;
  for (const d of [from, to])
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !Number.isFinite(Date.parse(d)) ||
      new Date(d).toISOString().slice(0, 10) !== d
    )
      fail();
  const a = Date.parse(from) - 10800000,
    b = Date.parse(to) + day - 10800000;
  if (b <= a || b - a > 93 * day) fail();
  const hour = (t: number) => new Date(t).toISOString().slice(0, 13);
  const { results } = await env.DB.prepare(
    `SELECT event,COALESCE(sum(CASE WHEN hour>=? THEN total ELSE 0 END),0) AS current,
 sum(CASE WHEN hour<? THEN total ELSE 0 END) AS previous FROM metrics m
 LEFT JOIN versions v ON m.version=v.id LEFT JOIN books b ON b.id=v.book LEFT JOIN curriculum c ON c.id=b.course
 WHERE hour>=? AND hour<? ${clauses.length ? "AND " + clauses.join(" AND ") : ""} GROUP BY event ORDER BY event`,
  )
    .bind(hour(a), hour(a), hour(2 * a - b), hour(b), ...values)
    .all();
  const ranking = await env.DB.prepare(
    `SELECT b.title,c.grade,c.subject,v.id AS version,
   SUM(CASE WHEN event='book_open' THEN total ELSE 0 END) AS opens,
   SUM(CASE WHEN event='preview_started' THEN total ELSE 0 END) AS reads,
   SUM(CASE WHEN event='download_response_success' THEN total ELSE 0 END) AS downloads
   FROM metrics m JOIN versions v ON m.version=v.id JOIN books b ON b.id=v.book JOIN curriculum c ON c.id=b.course
   WHERE hour>=? AND hour<? AND event IN ('book_open','preview_started','download_response_success') ${clauses.length ? " AND " + clauses.join(" AND ") : ""}
   GROUP BY v.id ORDER BY opens DESC, reads DESC, downloads DESC, v.id LIMIT 20`,
  )
    .bind(hour(a), hour(b), ...values)
    .all();
  return json({
    from,
    to,
    period: period || (p.get("from") || p.get("to") ? "custom" : "today"),
    today,
    timezone: "Asia/Kuwait",
    methodology: "v2",
    rows: results.map((r: any) => ({
      ...r,
      diff: r.current - r.previous,
      percent: r.previous === 0 ? null : (r.current - r.previous) / r.previous,
    })),
    ranking: ranking.results,
  });
}
export async function admin(
  req: Request,
  env: Env,
  action: string,
  identity: { actor: string; role: string },
) {
  const { actor, role } = identity;
  if (!allowed(action, role)) fail(403);
  if (req.method === "GET") {
    if (action === "overview")
      return json({
        role,
        actions: Object.keys(policy).filter((a) => allowed(a, role)),
      });
    if (action === "analytics")
      return analytics(env, new URL(req.url).searchParams);
    const query: Record<string, string> = {
      catalog:
        "SELECT b.title,v.id,v.state,i.state AS inspection,(SELECT count(*) FROM reviews WHERE version=v.id) AS reviews FROM versions v JOIN inventory i ON v.asset=i.id JOIN books b ON b.id=v.book ORDER BY v.id DESC LIMIT 100",
      reports: "SELECT * FROM reports ORDER BY id DESC LIMIT 100",
      audit: "SELECT * FROM audit ORDER BY id DESC LIMIT 100",
      settings: "SELECT key,value FROM settings",
    };
    if (!Object.hasOwn(query, action)) fail(405);
    return json((await env.DB.prepare(query[action]).all()).results);
  }
  if (
    req.method !== "POST" ||
    !["settings", "sync", "review", "approve", "publish", "withdraw"].includes(
      action,
    )
  )
    fail(405);
  const data = await input(req);
  if (action === "sync") return sync(env, actor, data);
  if (action === "settings") {
    if (typeof data.enabled !== "boolean") fail();
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO settings VALUES('reports',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      ).bind(String(data.enabled)),
      env.DB.prepare(
        "INSERT INTO audit(actor,action,target,result) VALUES(?,'settings','reports',?)",
      ).bind(actor, String(data.enabled)),
    ]);
    return json({ ok: true });
  }
  const v = data.version;
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 1) fail();
  let change: D1PreparedStatement;
  if (action === "review") {
    if (
      typeof data.evidence !== "string" ||
      !data.evidence.trim() ||
      data.evidence.length > 200
    )
      fail();
    change = env.DB.prepare(
      "INSERT INTO reviews(version,reviewer,evidence) VALUES(?,?,?)",
    ).bind(v, actor, data.evidence);
  } else {
    const states: Record<string, string> = {
      approve: "approved",
      publish: "published",
      withdraw: "withdrawn",
    };
    if (!Object.hasOwn(states, action)) fail(405);
    if (action === "publish") {
      const eligible = await env.DB.prepare(
        "SELECT object_key,etag,bytes FROM eligible WHERE version=? AND state='approved' AND NOT EXISTS(SELECT 1 FROM reviews WHERE version=? AND reviewer=?)",
      )
        .bind(v, v, actor)
        .first<{ object_key: string; etag: string; bytes: number }>();
      if (!eligible) fail(409);
      const head = await env.BOOKS.head(eligible.object_key);
      if (head?.etag !== eligible.etag || head.size !== eligible.bytes)
        fail(409);
    }
    change = env.DB.prepare("UPDATE versions SET state=? WHERE id=?").bind(
      states[action],
      v,
    );
  }
  const res = await env.DB.batch([
    change,
    env.DB.prepare(
      "INSERT INTO audit(actor,action,target,result) SELECT ?,?,?,'ok' WHERE changes()=1",
    ).bind(actor, action, String(v)),
  ]).catch(() => fail(409));
  if (!res[0].meta.changes) fail(404);
  return json({ ok: true });
}
