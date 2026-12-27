import { searchable } from "../src/lib/search.ts";
import type { Env, Book } from "./common.ts";

export type Trial = Book & {
  review: string;
  cover_key: string;
  cover_etag: string;
  cover_bytes: number;
  search_key: string;
};
export function enabled(env: Env) {
  return (
    env.ENVIRONMENT === "staging" &&
    !!env.REVIEW_BOOKS &&
    /^[a-f0-9]{32}$/.test(env.REVIEW_INDEX || "")
  );
}
function reject(): never {
  throw new Response(null, { status: 503 });
}
export async function trialBooks(env: Env): Promise<Trial[]> {
  if (!enabled(env)) return [];
  const index = await env.REVIEW_BOOKS!.get(
    "indexes/" + env.REVIEW_INDEX + ".json",
    { onlyIf: { etagMatches: env.REVIEW_INDEX! } },
  );
  if (
    !index ||
    !("body" in index) ||
    index.etag !== env.REVIEW_INDEX ||
    index.size > 96000
  )
    reject();
  const rows = await index.json<Trial[]>();
  if (!Array.isArray(rows) || !rows.length || rows.length > 120) reject();
  const ids = new Set(),
    versions = new Set();
  return rows.map((r) => {
    const {
      id,
      title,
      grade,
      track,
      subject,
      subject_name,
      version,
      pages,
      bytes,
      year,
      review,
      object_key,
      etag,
      cover_key,
      cover_etag,
      cover_bytes,
    } = r;
    const prefix = review === "hold" ? "hold/" : "trial/";
    if (
      !/^kb-[a-z0-9-]{3,64}$/.test(id) ||
      ids.has(id) ||
      versions.has(version) ||
      !Number.isSafeInteger(version) ||
      version < 50000 ||
      !Number.isInteger(grade) ||
      grade < 1 ||
      grade > 12 ||
      !["science", "literary", "common"].includes(track) ||
      (grade < 11 && track !== "common") ||
      !/^[a-z-]{2,32}$/.test(subject) ||
      ![title, subject_name].every(
        (t) =>
          typeof t === "string" &&
          t.length > 0 &&
          t.length < 100 &&
          !/[<>]/.test(t),
      ) ||
      !/^20\d\d-20\d\d$/.test(year) ||
      !["trial", "hold", "manual"].includes(review) ||
      ![pages, bytes, cover_bytes].every(
        (n) => Number.isSafeInteger(n) && n > 0,
      ) ||
      ![etag, cover_etag].every((e) => /^[a-f0-9]{32}(-\d+)?$/.test(e)) ||
      !object_key.startsWith(prefix) ||
      !cover_key.startsWith(prefix) ||
      !/^(?:hold|trial)\/[a-f0-9]{64}\.pdf$/.test(object_key) ||
      !/^(?:hold|trial)\/[a-f0-9]{64}\.webp$/.test(cover_key)
    )
      reject();
    ids.add(id);
    versions.add(version);
    return {
      id,
      title,
      grade,
      track,
      subject,
      subject_name,
      version,
      pages,
      bytes,
      year,
      review,
      object_key,
      etag,
      cover_key,
      cover_etag,
      cover_bytes,
      kind: "trial",
      level: null,
      semester: 1,
      edition: "نسخة محلولة",
      source: "/method/",
      source_name: "طريقة المراجعة",
      search_key: searchable(
        title +
          " " +
          subject_name +
          " " +
          subject +
          " محلول محلولة" +
          (subject === "math" ? " maths" : ""),
      ),
    };
  });
}
export async function trialTable(env: Env) {
  const cols =
    "id title grade track subject subject_name version pages bytes year review kind level semester edition source source_name search_key".split(
      " ",
    );
  const rows = (await trialBooks(env)).map((r) =>
    Object.fromEntries(cols.map((k) => [k, r[k as keyof Trial]])),
  );
  const projection = cols
    .map((k) => {
      const expr = "json_extract(value,'$." + k + "')";
      return (
        (["grade", "semester"].includes(k)
          ? "CAST(" + expr + " AS INTEGER)"
          : expr) +
        " AS " +
        k
      );
    })
    .join(",");
  return {
    table: "(SELECT " + projection + " FROM json_each(?))",
    args: [JSON.stringify(rows)],
  };
}
export async function trialCover(env: Env, b: Trial, head: boolean) {
  if (!enabled(env) || b.kind !== "trial")
    throw new Response(null, { status: 404 });
  const obj = head
    ? await env.REVIEW_BOOKS!.head(b.cover_key)
    : await env.REVIEW_BOOKS!.get(b.cover_key, {
        onlyIf: { etagMatches: b.cover_etag },
      });
  if (
    !obj ||
    obj.etag !== b.cover_etag ||
    obj.size !== b.cover_bytes ||
    (!head && !("body" in obj))
  )
    throw new Response(null, { status: 404 });
  return new Response(head ? null : (obj as R2ObjectBody).body, {
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(obj.size),
    },
  });
}
