import { trialBooks, trialTable, type Trial } from "./trial.ts";
import { searchable as normalize } from "../src/lib/search.ts";
export { normalize };
import samples from "./samples.json" with { type: "json" };
export interface Env {
  DB: D1Database;
  REVIEW_BOOKS?: R2Bucket;
  REVIEW_INDEX?: string;
  STUDY_INDEX?: string;
  BOOKS: R2Bucket;
  ASSETS: Fetcher;
  ENVIRONMENT: string;
  ACCESS_ISSUER?: string;
  ACCESS_AUD?: string;
  ADMIN_ORIGIN?: string;
  REPORT_LIMIT?: RateLimit;
  PUBLIC_ORIGIN?: string;
  PUBLIC_OPERATOR?: string;
  PUBLIC_CONTACT?: string;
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
  kind: string;
  level: number | null;
  pages: number;
  version: number;
  bytes: number;
  object_key: string;
  etag: string;
};
export function exposed(b: Book) {
  const {
    object_key,
    etag,
    cover_key,
    cover_bytes,
    cover_etag,
    search_key,
    ...data
  } = b as Trial;
  return data;
}
export function fail(status = 400): never {
  throw new Response(null, { status });
}
// Restrict staging at the query boundary, before filtering, ordering or pagination.
const pinned = JSON.stringify(
  samples.map(({ id, version, bytes, etag, sha256 }) => ({
    id,
    version,
    bytes,
    etag,
    sha256,
  })),
);
export function visible(env: Env) {
  if (env.ENVIRONMENT === "staging")
    return {
      table: `(SELECT l.* FROM live l
    JOIN versions v ON v.id=l.version
    JOIN inventory i ON i.id=v.asset
    JOIN json_each(?) pin ON l.id=json_extract(pin.value,'$.id')
    WHERE l.kind='demo' AND l.source='/about/' AND l.pages=3
    AND l.version=json_extract(pin.value,'$.version')
    AND l.bytes=json_extract(pin.value,'$.bytes')
    AND l.etag=json_extract(pin.value,'$.etag')
    AND i.sha256=json_extract(pin.value,'$.sha256'))`,
      args: [pinned],
    };
  return {
    table: "(SELECT * FROM live WHERE kind<>'demo' AND id NOT LIKE 'demo-%')",
    args: [],
  };
}
export async function current(env: Env, id: string) {
  if (env.ENVIRONMENT === "staging" && id.startsWith("kb-"))
    return (await trialBooks(env)).find((b) => b.id === id) ?? null;
  const { table, args } = visible(env);
  return env.DB.prepare(
    "SELECT " + fields + ",object_key,etag FROM " + table + " WHERE id=?",
  )
    .bind(...args, id)
    .first<Book>();
}
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status });
export async function input(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) fail(403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    fail(415);
  const size = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > 4096) fail(413);
  if (req.headers.has("content-encoding")) fail(415);
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength !== size || bytes.byteLength > 4096) fail(413);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    fail();
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  return value as Record<string, unknown>;
}
export const fields =
  "id,title,edition,kind,year,grade,semester,track,subject,subject_name,source_name,source,version,CASE WHEN kind='demo' THEN NULL ELSE level END AS level,pages,bytes";
export function filters(p: URLSearchParams, prefix = "") {
  for (const key of [
    "grade",
    "semester",
    "track",
    "subject",
    ...(prefix ? ["from", "to"] : ["q", "page", "ids", "stage"]),
  ])
    if (p.getAll(key).length > 1) fail();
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
export async function catalogue(env: Env, p: URLSearchParams) {
  const { clauses, values } = filters(p);
  const trial = p.get("scope") === "trial" && env.ENVIRONMENT === "staging";
  const { table, args } = trial ? await trialTable(env) : visible(env);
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
    العلمي: "علمي",
    الادبي: "ادبي",
    اول: "1",
    ثاني: "2",
    اولي: "1",
    ثالث: "3",
    رابع: "4",
    خامس: "5",
    سادس: "6",
    سابع: "7",
    ثامن: "8",
    تاسع: "9",
    عاشر: "10",
  };
  const terms = q.replace(
    /(?:^| )(?:ال|لل)?فصل (?:ال)?(اول|ثاني|[12])(?= |$)/g,
    (_, term) => {
      clauses.push("semester=?");
      values.push(["اول", "1"].includes(term) ? 1 : 2);
      return " ";
    },
  );
  for (let word of terms
    .replace(/(?:^| )(?:(?:ال|لل)?صف )?(?:ال)?ثاني عشر(?= |$)/g, " 12")
    .replace(/(?:^| )(?:(?:ال|لل)?صف )?(?:ال)?حادي عشر(?= |$)/g, " 11")
    .split(/\s+/)) {
    if (
      !word ||
      [
        "كتاب",
        "حل",
        "الصف",
        "للصف",
        "صف",
        "الفصل",
        "فصل",
        "للفصل",
        "حلول",
      ].includes(word)
    )
      continue;
    if (word.startsWith("ال") && Object.hasOwn(aliases, word.slice(2)))
      word = word.slice(2);
    word = Object.hasOwn(aliases, word) ? aliases[word] : word;
    if (/^\d+$/.test(word)) {
      clauses.push("grade=?");
      values.push(Number(word));
    } else if (["علمي", "ادبي", "scientific", "literary"].includes(word)) {
      clauses.push("track IN (?,'common')");
      values.push(
        ["علمي", "scientific"].includes(word) ? "science" : "literary",
      );
    } else {
      clauses.push("(subject=? OR instr(search_key,?)>0)");
      values.push(word, word);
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
    clauses.push("id IN (SELECT value FROM json_each(?))");
    values.push(JSON.stringify(a));
  }
  const pageText = p.get("page") ?? "1";
  if (!/^(?:[1-9]\d{0,2}|1000)$/.test(pageText)) fail();
  const page = Number(pageText);
  const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
  const { results } = await env.DB.prepare(
    "SELECT " +
      fields +
      (trial ? ",review" : "") +
      " FROM " +
      table +
      where +
      " ORDER BY grade DESC,id LIMIT 25 OFFSET ?",
  )
    .bind(...args, ...values, (page - 1) * 24)
    .all();
  return { items: results.slice(0, 24), more: results.length > 24, page };
}
