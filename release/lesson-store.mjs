// One immutable video per lesson after first publication. Counts never move
// from one video to another when the owner reorders or retires a lesson.
const idPattern = /^[a-zA-Z0-9_-]{11}$/;
export function youtubeId(value) {
  if (typeof value !== "string" || value.length > 640) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    const host = url.hostname,
      path = url.pathname;
    let id;
    if (host === "youtu.be") id = path.slice(1);
    else if (
      ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(host)
    ) {
      if (path === "/watch" && url.searchParams.getAll("v").length === 1)
        id = url.searchParams.get("v");
      else id = path.match(/^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/)?.[1];
    }
    return idPattern.test(id || "") ? id : null;
  } catch {
    return null;
  }
}
const url = (id) => "https://www.youtube.com/watch?v=" + id;
const fields =
  "id,title,label,video,published,revision,impressions,clicks,locked";
export async function lessons(db, admin = false) {
  const { results } = await db
    .prepare(
      "SELECT " +
        fields +
        " FROM lesson_banners " +
        (admin ? "" : "WHERE published=1 ") +
        "ORDER BY id DESC",
    )
    .all();
  return results
    .filter((row) => admin || idPattern.test(row.video || ""))
    .map((row) => ({
      title: row.title,
      label: row.label,
      link: row.video ? url(row.video) : "",
      impressions: row.impressions,
      clicks: row.clicks,
      ...(admin
        ? {
            id: row.id,
            revision: row.revision,
            published: !!row.published,
            locked: !!row.locked,
          }
        : { video: row.video }),
    }));
}
function reject(code) {
  throw new Response(null, { status: code });
}
export async function saveLesson(db, data) {
  const { id, revision, title, label, link, published } = data;
  if (
    ![id, revision].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    !id !== !revision ||
    typeof published !== "boolean" ||
    typeof link !== "string" ||
    ![title, label].every(
      (x) =>
        typeof x === "string" &&
        !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(x),
    ) ||
    !title.trim() ||
    title.length > 90 ||
    label.length > 65
  )
    reject(400);
  const video = youtubeId(link.trim());
  if (!video && (published || link.trim())) reject(400);
  const args = [
    title.trim(),
    label.trim(),
    video,
    Number(published),
    Number(published),
  ];
  const stmt = id
    ? db
        .prepare(
          `UPDATE OR IGNORE lesson_banners SET title=?,label=?,video=?,published=?,locked=max(locked,?),revision=revision+1
 WHERE id=? AND revision=? AND (locked=0 OR video=?) RETURNING id`,
        )
        .bind(...args, id, revision, video)
    : db
        .prepare(
          "INSERT OR IGNORE INTO lesson_banners(title,label,video,published,locked) VALUES(?,?,?,?,?) RETURNING id",
        )
        .bind(...args);
  const [changed] = await db.batch([
    stmt,
    db
      .prepare(
        "INSERT INTO control_log(action,target,result) SELECT 'lesson', CAST(? AS TEXT), ? WHERE changes()=1",
      )
      .bind(id || "new", published ? "published" : "hidden"),
  ]);
  if (!changed.results.length) reject(409);
  return { id: changed.results[0].id };
}
const root = "https://kuwaitibooks.com";
export async function lessonEvent(req, env) {
  const h = req.headers,
    u = new URL(req.url);
  const reply = (status, body = null) =>
    new Response(body, {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
        "X-Robots-Tag": "noindex",
        "X-Content-Type-Options": "nosniff",
      },
    });
  if (req.method !== "POST") return reply(405);
  if (
    u.origin !== root ||
    u.search ||
    h.get("Origin") !== root ||
    h.get("Sec-Fetch-Site") !== "same-origin" ||
    h.get("DNT") === "1" ||
    h.get("Sec-GPC") === "1" ||
    /bot\b|crawler|spider|headless|lighthouse/i.test(
      h.get("User-Agent") || "",
    ) ||
    /prefetch|prerender/i.test(
      [h.get("Purpose"), h.get("Sec-Purpose")].join(" "),
    )
  )
    return reply(403);
  if (
    env.ENVIRONMENT !== "production" ||
    env.ACTIVITY_ENABLED !== "true" ||
    !env.ACTIVITY_DB ||
    !env.REPORT_LIMIT
  )
    return reply(503);
  if (
    h.get("Content-Type") !== "text/plain" ||
    h.has("Content-Encoding") ||
    h.get("Content-Length") !== "13"
  )
    return reply(400);
  const body = await req.text();
  if (!/^[vc]:[\w-]{11}$/.test(body)) return reply(400);
  const kind = body[0] === "v" ? "impressions" : "clicks";
  const limit = await env.REPORT_LIMIT.limit({
    key: "lesson:" + kind + ":" + (h.get("CF-Connecting-IP") || "unknown"),
  });
  if (!limit.success) return reply(429);
  const row = await env.ACTIVITY_DB.prepare(
    "UPDATE lesson_banners SET " +
      kind +
      "=" +
      kind +
      "+1 WHERE video=? AND published=1 RETURNING impressions,clicks",
  )
    .bind(body.slice(2))
    .first();
  return row ? reply(200, JSON.stringify(row)) : reply(404);
}
