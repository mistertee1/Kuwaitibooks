export interface Env {
  DB: D1Database;
  BOOKS: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUD?: string;
  ADMIN_ORIGIN?: string;
  REPORT_LIMIT?: RateLimit;
  PUBLIC_ORIGIN?: string;
}
export type Book = {
  id: string;
  title: string;
  year: string;
  grade: number;
  semester: number;
  track: string;
  subject: string;
  subject_name: string;
  edition: string;
  source: string;
  source_name: string;
  level: number;
  pages: number;
  version: number;
  bytes: number;
  object_key: string;
  etag: string;
};
export function exposed(b: Book) {
  const { object_key, etag, ...data } = b;
  return data;
}
export function fail(status = 400): never {
  throw new Response(null, { status });
}
export const current = (db: D1Database, id: string) =>
  db.prepare("SELECT * FROM live WHERE id=?").bind(id).first<Book>();
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status });
export async function input(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) fail(403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    fail(415);
  const size = Number(req.headers.get("content-length"));
  if (!size || size > 4096) fail(413);
  const value: unknown = await req.json().catch(() => fail());
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  return value as Record<string, unknown>;
}
export const fields =
  "id,title,edition,kind,year,grade,semester,track,subject,subject_name,source_name,source,version,level,pages,bytes";
export function filters(p: URLSearchParams, prefix = "") {
  const clauses: string[] = [],
    values: (number | string)[] = [];
  for (const [k, re] of Object.entries({
    grade: /^(?:[1-9]|1[012])$/,
    semester: /^[12]$/,
    track: /^(science|literary|common)$/,
    subject: /^[a-z0-9-]{1,50}$/,
  })) {
    const v = p.get(k);
    if (!v) continue;
    if (!re.test(v)) fail();
    clauses.push(prefix + k + (k === "track" ? " IN (?,'common')" : "=?"));
    values.push(v);
  }
  return { clauses, values };
}
export function metric(db: D1Database, event: string, v = 0) {
  return db
    .prepare(
      "INSERT INTO metrics VALUES(strftime('%Y-%m-%dT%H','now'),?,?,1) ON CONFLICT DO UPDATE SET total=total+1",
    )
    .bind(v, event)
    .run();
}
export function normalize(s: string) {
  return s
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[إآأٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .toLowerCase()
    .trim();
}
export async function catalogue(env: Env, p: URLSearchParams) {
  const { clauses, values } = filters(p);
  const q = normalize(p.get("q") || "");
  if (q.length > 80) fail();
  const aliases: Record<string, string> = {
    فيز: "فيزياء",
    فيزيا: "فيزياء",
    كيم: "كيمياء",
    انجليزي: "انجليزي",
    رياضه: "رياضيات",
    ماث: "رياضيات",
    عربي: "عربي",
    علمي: "science",
    ادبي: "literary",
    اول: "1",
    ثاني: "2",
    اولى: "1",
    ثالث: "3",
    رابع: "4",
    خامس: "5",
    سادس: "6",
    سابع: "7",
    ثامن: "8",
    تاسع: "9",
    عاشر: "10",
  };
  const terms = q.replace(/(?:ال)?فصل\s+(?:ال)?(اول|ثاني|[12])/g, (_, term) => {
    clauses.push("semester=?");
    values.push(["اول", "1"].includes(term) ? 1 : 2);
    return " ";
  });
  for (let word of terms
    .replace(/(ال)?ثاني عشر/g, "12")
    .replace(/(ال)?حادي عشر/g, "11")
    .split(/\s+/)
    .slice(0, 10)) {
    if (
      !word ||
      ["كتاب", "حل", "الصف", "صف", "الفصل", "فصل", "حلول"].includes(word)
    )
      continue;
    if (word.startsWith("ال") && Object.hasOwn(aliases, word.slice(2)))
      word = word.slice(2);
    word = Object.hasOwn(aliases, word) ? aliases[word] : word;
    if (/^\d+$/.test(word)) {
      clauses.push("grade=?");
      values.push(Number(word));
    } else if (["science", "literary"].includes(word)) {
      clauses.push("track IN (?,'common')");
      values.push(word);
    } else {
      clauses.push("instr(search_key,?)>0");
      values.push(word);
    }
  }
  if (p.get("stage")) {
    const stage = p.get("stage")!;
    if (!["primary", "middle", "secondary"].includes(stage)) fail();
    clauses.push("grade IN (SELECT id FROM grades WHERE stage=?)");
    values.push(stage);
  }
  const ids = p.get("ids");
  if (ids) {
    const a = ids.split(",");
    if (a.length > 100 || a.some((id) => !/^[a-z0-9-]{3,120}$/.test(id)))
      fail();
    clauses.push("id IN (" + a.map(() => "?").join(",") + ")");
    values.push(...a);
  }
  const page = Number(p.get("page") || 1);
  if (!Number.isInteger(page) || page < 1 || page > 1000) fail();
  const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
  const { results } = await env.DB.prepare(
    "SELECT " +
      fields +
      " FROM live" +
      where +
      " ORDER BY grade DESC,id LIMIT 25 OFFSET ?",
  )
    .bind(...values, (page - 1) * 24)
    .all();
  return { items: results.slice(0, 24), more: results.length > 24, page };
}
