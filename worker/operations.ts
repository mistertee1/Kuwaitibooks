import { recordTick } from "./heartbeat.ts";
// Staging-only cron. No public fetch handler, user input, book bucket or token.
export interface Operations {
  ENVIRONMENT: string;
  DB: D1Database;
  VAULT: R2Bucket;
  STUDENT: Fetcher;
}

const tables = [
  "years",
  "stages",
  "grades",
  "subjects",
  "curriculum",
  "sources",
  "books",
  "inventory",
  "versions",
  "reviews",
  "tasks",
  "admins",
  "audit",
  "sync_runs",
  "settings",
  "reports",
  "metrics",
  "content_holds",
  "trial_reports",
  "activity_hourly",
  "lab_daily",
  "lab_topic_daily",
  "lab_design_daily",
  "lab_quality_daily",
  "lab_settings",
  "lab_knowledge_review",
  "lab_ai_budget",
  "lab_metric_coverage",
  "control",
  "control_log",
];
const cap = 2500;
const schemaSQL =
  "SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY rowid";
const snapshotKey = (time: number) =>
  "snapshots/" + new Date(time).toISOString().slice(0, 10) + ".json";

export async function saveDay(env: Operations, time: number) {
  if (env.ENVIRONMENT !== "staging") throw Error("environment");
  const key = snapshotKey(time);
  const existing = await env.VAULT.head(key);
  if (existing) {
    if (
      existing.size <= 0 ||
      existing.size > 2_000_000 ||
      existing.checksums.sha256?.byteLength !== 32
    )
      throw Error("snapshot metadata");
    return "exists";
  }
  const probe = await env.DB.prepare(schemaSQL).all<{
    name: string;
    type: string;
    sql: string;
  }>();
  const found = probe.results
    .filter((r) => r.type === "table")
    .map((r) => r.name);
  if (
    found.some(
      (n) =>
        !["intents", "lab_event_dedupe"].includes(n) && !tables.includes(n),
    ) ||
    tables.some((n) => n !== "trial_reports" && !found.includes(n))
  )
    throw Error("unexpected schema");
  const selected = tables.filter((t) => found.includes(t));
  // One consistent D1 transaction. The intentionally short-lived intents table remains empty on restore.
  const [schema, ...pages] = await env.DB.batch([
    env.DB.prepare(schemaSQL),
    ...selected.map((t) =>
      env.DB.prepare('SELECT * FROM "' + t + '" LIMIT ' + (cap + 1)),
    ),
  ]);
  if (
    JSON.stringify(schema.results) !== JSON.stringify(probe.results) ||
    pages.some((p) => !p.success || p.results.length > cap)
  )
    throw Error("incomplete");
  const payload = JSON.stringify({
    format: 1,
    environment: "staging",
    created: new Date(time).toISOString(),
    schema: schema.results,
    tables: Object.fromEntries(pages.map((p, i) => [selected[i], p.results])),
  });
  const bytes = new TextEncoder().encode(payload);
  if (bytes.byteLength > 2_000_000) throw Error("size");
  const sum = await crypto.subtle.digest("SHA-256", bytes);
  const write = await env.VAULT.put(key, bytes, {
    onlyIf: { etagDoesNotMatch: "*" },
    sha256: sum,
    httpMetadata: {
      contentType: "application/json",
      cacheControl: "private, no-store",
    },
  });
  const copy = await env.VAULT.get(key);
  if (!copy || copy.size > 2_000_000) throw Error("snapshot missing");
  const read = await copy.arrayBuffer();
  const observed = new Uint8Array(await crypto.subtle.digest("SHA-256", read));
  const expected = new Uint8Array(
    write ? sum : (copy.checksums.sha256 ?? new ArrayBuffer(0)),
  );
  if (
    expected.length !== observed.length ||
    !observed.every((b, i) => b === expected[i])
  )
    throw Error("verify");
  return write ? "stored" : "exists";
}

const paths = [
  ["library", "/library/", 200],
  ["catalogue", "/api/v1/books", 200],
  ["admin", "/admin/", 403],
  ["robots", "/robots.txt", 200],
] as const;
export async function inspect(env: Operations) {
  const results = await Promise.all(
    paths.map(async ([check, path, status]) => {
      const start = Date.now();
      let r: Response | undefined;
      try {
        r = await env.STUDENT.fetch(
          "https://kuwaiti-books-staging.eleensd.workers.dev" + path,
          { redirect: "manual", signal: AbortSignal.timeout(12000) },
        );
        let ok =
          r.status === status &&
          r.headers.get("X-Robots-Tag") === "noindex" &&
          r.headers.get("X-Frame-Options") === "DENY" &&
          /\bno-store\b/.test(r.headers.get("Cache-Control") || "");
        if (ok && check === "catalogue")
          ok = (await r.json<{ items: unknown[] }>()).items.length === 4;
        if (ok && check === "library")
          ok = (await r.text()).includes("staging-note");
        if (ok && check === "robots")
          ok = /Disallow: \/\s*$/.test(await r.text());
        return { check, ok, status: r.status, ms: Date.now() - start };
      } catch {
        return { check, ok: false, status: 0, ms: Date.now() - start };
      } finally {
        if (r?.body && !r.bodyUsed) await r.body.cancel().catch(() => {});
      }
    }),
  );
  return results;
}
export async function tick(env: Operations, now: number) {
  if (env.ENVIRONMENT !== "staging") throw Error("environment");
  const [checks, backup, cleanup] = await Promise.all([
    inspect(env),
    saveDay(env, now).catch(() => "failed"),
    env.DB.prepare("DELETE FROM intents WHERE created<datetime('now','-1 day')")
      .run()
      .then((x) => x.success)
      .catch(() => false),
  ]);
  const ok = checks.every((c) => c.ok) && backup !== "failed" && cleanup;
  const state = {
    at: new Date(now).toISOString(),
    ok,
    checks,
    backup,
    cleanup,
  };
  try {
    if (!(await env.VAULT.put("health/latest.json", JSON.stringify(state))))
      throw Error("health write");
  } catch {
    await recordTick(env.DB, now, false);
    throw Error("health write");
  }
  await recordTick(env.DB, now, ok);
  if (!ok) {
    await env.VAULT.put("health/last-error.json", JSON.stringify(state));
    console.error(JSON.stringify(state));
    throw Error("staging checks failed");
  }
  return state;
}
export default {
  async scheduled(event, env) {
    await tick(env, event.scheduledTime);
  },
} satisfies ExportedHandler<Operations>;
