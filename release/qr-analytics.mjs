// Aggregate QR attribution only. No visitor IDs, IPs, cookies or referrers.
const origin = "https://kuwaitibooks.com";
const kuwaitDay = (now = Date.now()) =>
  new Date(now + 3 * 3600000).toISOString().slice(0, 10);
const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export async function qrResponse(req, env, curriculum) {
  const u = new URL(req.url);
  if (u.pathname !== "/qr" && !u.pathname.startsWith("/qr/")) return null;
  const send = (status, location) =>
    new Response(null, {
      status,
      headers: {
        ...headers,
        ...(location ? { Location: origin + location } : {}),
      },
    });
  if (u.origin !== origin) return send(403);
  if (!["GET", "HEAD"].includes(req.method)) return send(405);
  if (u.search) return send(404);
  const target = u.pathname === "/qr" ? "/" : u.pathname.slice(3);
  const item = curriculum.get(target);
  if (target !== "/" && !item) return send(404);
  const purpose = [
    req.headers.get("Purpose"),
    req.headers.get("Sec-Purpose"),
  ].join(" ");
  const mode = req.headers.get("Sec-Fetch-Mode");
  if (
    req.method === "GET" &&
    req.headers.get("Sec-GPC") !== "1" &&
    req.headers.get("DNT") !== "1" &&
    !/bot\b|crawler|spider|preview/i.test(
      req.headers.get("User-Agent") || "",
    ) &&
    !/prefetch|prerender/i.test(purpose) &&
    (!mode || mode === "navigate") &&
    env.ENVIRONMENT === "production" &&
    env.QR_ENABLED === "true" &&
    env.QR_DB
  ) {
    try {
      await env.QR_DB.prepare(
        "INSERT INTO qr_daily(day,target,grade,track,subject,hits) VALUES(?,?,?,?,?,1) ON CONFLICT(day,target) DO UPDATE SET hits=hits+1",
      )
        .bind(
          kuwaitDay(),
          target,
          item?.grade ?? 0,
          item?.track ?? "",
          item?.subject ?? "",
        )
        .run();
    } catch {
      // Reading must continue when analytics is unavailable.
    }
  }
  return send(302, target);
}

export async function qrReport(db, days) {
  if (![1, 7, 30, 90].includes(days)) throw new RangeError("Invalid period");
  if (!db) return { available: false };
  const to = kuwaitDay();
  const from = kuwaitDay(Date.now() - (days - 1) * 86400000);
  const result = await db
    .prepare(
      "SELECT target,grade,track,subject,SUM(hits) AS hits FROM qr_daily WHERE day BETWEEN ? AND ? GROUP BY target,grade,track,subject ORDER BY hits DESC,target",
    )
    .bind(from, to)
    .all();
  const rows = result.results;
  return {
    available: true,
    from,
    to,
    rows,
    grades: [...new Set(rows.map((r) => r.grade).filter(Boolean))]
      .map((grade) => ({
        grade,
        hits: rows
          .filter((r) => r.grade === grade)
          .reduce((n, r) => n + Number(r.hits), 0),
      }))
      .sort((a, b) => b.hits - a.hits),
    total: rows.reduce((n, r) => n + Number(r.hits), 0),
    platform: rows.find((r) => r.target === "/")?.hits ?? 0,
  };
}
