import { fail, json, type Book, type Env } from "./common.ts";
export function parseName(key: string) {
  if (key.includes("..") || key.includes("\\") || key.length > 400) return null;
  const m =
    /^(?:incoming|published)\/(\d{4}-\d{4})\/sem-([12])\/grade-([1-9]|1[012])\/(science|literary|common)\/([a-z0-9-]+)\/([a-z0-9-]+)\/([a-z0-9-]+)\.pdf$/.exec(
      key,
    );
  if (m) {
    const [, year, semester, grade, track, subject, edition, version] = m;
    if (
      (+grade < 11 && track !== "common") ||
      Number(year.slice(5)) !== Number(year.slice(0, 4)) + 1
    )
      return null;
    return { year, semester, grade, track, subject, edition, version };
  }
  const old =
    /^(?:incoming\/)?([a-z]+)-([1-9]|1[012])(-lit)?-s([12])-inpage-solved-smart150\.pdf$/.exec(
      key,
    );
  if (
    !old ||
    (old[3] && Number(old[2]) < 11) ||
    !"arabic english islamic quran science watani psychology physics philosophy nahw maths kuwait it home history geology geography french digital constitution chemistry biology balagha"
      .split(" ")
      .includes(old[1])
  )
    return null;
  return {
    subject: old[1] === "maths" ? "math" : old[1],
    grade: old[2],
    track: old[3] ? "literary" : null,
    semester: old[4],
    year: null,
    edition: null,
    version: null,
  };
}
export async function sync(
  env: Env,
  actor: string,
  data: Record<string, unknown>,
) {
  const cursor = data.cursor ?? undefined;
  if (
    cursor !== undefined &&
    (typeof cursor !== "string" || cursor.length > 2048)
  )
    fail();
  const page = await env.BOOKS.list({ limit: 20, cursor });
  const next = page.truncated ? page.cursor : null;
  const batch: D1PreparedStatement[] = [];
  let ignored = 0,
    unknown = 0;
  for (const item of page.objects) {
    if (
      !item.size ||
      !/^(incoming|published)\//.test(item.key) ||
      !item.key.endsWith(".pdf")
    ) {
      ignored++;
      continue;
    }
    const hint = parseName(item.key);
    if (!hint) unknown++;
    batch.push(
      env.DB.prepare(
        "UPDATE inventory SET state='conflict' WHERE object_key=? AND (etag<>? OR bytes<>?)",
      ).bind(item.key, item.etag, item.size),
    );
    batch.push(
      env.DB.prepare(
        "INSERT INTO inventory(object_key,etag,bytes,hint,state) VALUES(?,?,?,?,?) ON CONFLICT(object_key,etag,bytes) DO NOTHING",
      ).bind(
        item.key,
        item.etag,
        item.size,
        JSON.stringify(hint),
        hint ? "pending" : "quarantined",
      ),
    );
  }
  if (data.dryRun === false) {
    batch.push(
      env.DB.prepare(
        "INSERT INTO sync_runs(actor,cursor,count) VALUES(?,?,?)",
      ).bind(actor, next, page.objects.length),
    );
    batch.push(
      env.DB.prepare(
        "INSERT INTO audit(actor,action,target,result) VALUES(?,'sync','inventory','ok')",
      ).bind(actor),
    );
    await env.DB.batch(batch);
  }
  return json({
    dryRun: data.dryRun !== false,
    scanned: page.objects.length,
    unknown,
    ignored,
    next,
  });
}
export function range(header: string | null, size: number) {
  if (header === null) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!m || (!m[1] && !m[2])) return false;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start >= size ||
    end < start
  )
    return false;
  return { offset: start, length: end - start + 1 };
}
// Finalize one user intent only. Errors in analytics must not affect R2 responses.
async function finishIntent(
  db: D1Database,
  version: number,
  intent: string,
  success: boolean,
) {
  const change = db
    .prepare(
      "UPDATE intents SET served=? WHERE version=? AND id=? AND served=0 AND created>=datetime('now','-15 minutes')",
    )
    .bind(success ? 1 : -1, version, intent);
  // The existing count_success trigger handles transitions from 0 to 1.
  if (success) {
    await change.run();
    return;
  }
  await db.batch([
    change,
    db
      .prepare(
        "INSERT INTO metrics SELECT strftime('%Y-%m-%dT%H','now'),?,'download_failed',1 WHERE changes()=1 ON CONFLICT DO UPDATE SET total=total+1",
      )
      .bind(version),
  ]);
}
type StoredBook = Pick<
  Book,
  "id" | "kind" | "version" | "bytes" | "object_key" | "etag"
>;
export async function file(
  req: Request,
  env: Env,
  book: StoredBook,
  download: boolean,
) {
  const intent = new URL(req.url).searchParams.get("intent");
  const tracked =
    book.kind !== "trial" &&
    download &&
    req.method === "GET" &&
    intent &&
    /^[a-f0-9-]{36}$/.test(intent);
  let result: Response;
  try {
    result = await serve(req, env, book, download);
  } catch (err) {
    if (tracked && !req.headers.has("Range"))
      await finishIntent(env.DB, book.version, intent!, false).catch(() => {});
    throw err;
  }
  if (tracked && result.ok)
    await finishIntent(env.DB, book.version, intent!, true).catch(() => {});
  return result;
}
async function serve(
  req: Request,
  env: Env,
  book: StoredBook,
  download: boolean,
) {
  const { bytes, object_key, etag } = book;
  const bucket =
    book.kind === "trial"
      ? env.ENVIRONMENT === "staging"
        ? env.REVIEW_BOOKS
        : null
      : env.BOOKS;
  if (!bucket) fail(404);
  const actual = await bucket.head(object_key);
  if (!actual || actual.etag !== etag || actual.size !== bytes) fail(404);
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    ETag: actual.httpEtag,
    "Content-Disposition":
      (download ? "attachment" : "inline") + '; filename="' + book.id + '.pdf"',
  });
  const condition = req.headers.get("If-Range");
  const r = range(
    condition && condition !== actual.httpEtag
      ? null
      : req.headers.get("Range"),
    bytes,
  );
  if (r === false)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + bytes },
    });
  if (r)
    headers.set(
      "Content-Range",
      `bytes ${r.offset}-${r.offset + r.length - 1}/${bytes}`,
    );
  headers.set("Content-Length", String(r ? r.length : bytes));
  const spec = { headers, status: r ? 206 : 200 };
  if (req.method === "HEAD") return new Response(null, spec);
  const obj = await bucket.get(object_key, {
    onlyIf: { etagMatches: etag },
    range: r || undefined,
  });
  if (!obj || !("body" in obj) || obj.etag !== etag) fail(404);
  return new Response(obj.body, spec);
}
