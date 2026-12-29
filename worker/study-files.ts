import { fail, type Env } from "./common.ts";
import { file } from "./storage.ts";

type StudyRow = { id: string; bytes: number; etag: string };
const idPattern =
  /^kuwaiti-books-[a-z]+-(11|12)(-lit)?-s1-(memo-(solved|unsolved)|model-exam-[12]-(solved|unsolved)|question-bank-(solved|unsolved)|short-tests-(solved|unsolved)|past-exams-(solved|unsolved)|language-functions-(solved|unsolved)|terms|mind-maps|quick-revision)$/;
const etagPattern = /^[a-f0-9]{32}(-[0-9]+)?$/;

function pin(env: Env) {
  if (env.ENVIRONMENT !== "staging" || !env.REVIEW_BOOKS) return null;
  const match = /^([a-f0-9]{64}):([a-f0-9]{32})$/.exec(env.STUDY_INDEX || "");
  return match
    ? { key: "indexes/study-" + match[1] + ".json", etag: match[2] }
    : null;
}

async function studyRows(env: Env) {
  const p = pin(env);
  if (!p) return null;
  const obj = await env.REVIEW_BOOKS!.get(p.key, {
    onlyIf: { etagMatches: p.etag },
  });
  if (!obj || !("body" in obj)) return null;
  if (obj.etag !== p.etag || obj.size > 96000) return null;
  const rows = await obj.json<StudyRow[]>();
  if (!Array.isArray(rows) || rows.length !== 474) return null;
  const ids = new Set<string>();
  for (const row of rows) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !idPattern.test(row.id) ||
      ids.has(row.id) ||
      !Number.isSafeInteger(row.bytes) ||
      row.bytes <= 0 ||
      row.bytes > 100000000 ||
      typeof row.etag !== "string" ||
      !etagPattern.test(row.etag)
    )
      return null;
    ids.add(row.id);
  }
  return rows;
}

export async function studyAvailable(env: Env) {
  try {
    return !!(await studyRows(env));
  } catch {
    return false;
  }
}

export async function studyFile(req: Request, env: Env) {
  if (req.method !== "GET" && req.method !== "HEAD") fail(405);
  const url = new URL(req.url);
  const match = /^\/api\/v1\/study\/([a-z0-9-]+)\/(preview|download)$/.exec(
    url.pathname,
  );
  const configured = pin(env);
  if (!match || url.search || !configured) fail(404);
  if (!idPattern.test(match[1])) fail(404);
  const rows = await studyRows(env);
  if (!rows) fail(503);
  const row = rows.find((item) => item.id === match[1]);
  if (!row) fail(404);
  return file(
    req,
    env,
    {
      id: row.id,
      kind: "trial",
      version: 0,
      object_key: row.id + ".pdf",
      bytes: row.bytes,
      etag: row.etag,
    },
    match[2] === "download",
  );
}
