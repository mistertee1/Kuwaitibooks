// Internal scheduled module. No HTTP handler, secrets, source PDFs or student service binding.
const expected = {
  CATALOG:
    "years stages grades subjects curriculum sources books inventory versions reviews tasks admins audit sync_runs settings reports metrics intents content_holds activity_hourly lab_daily lab_topic_daily lab_design_daily lab_quality_daily lab_settings lab_knowledge_review lab_ai_budget lab_metric_coverage lab_event_dedupe control control_log",
  ACTIVITY: "usage_daily feedback control control_log lesson_banners activity_hourly lab_daily lab_topic_daily lab_design_daily lab_quality_daily lab_settings lab_knowledge_review lab_ai_budget lab_metric_coverage lab_event_dedupe",
  QR: "qr_daily",
};
const schema =
  "SELECT type,name,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY rowid";
const day = (ms) => new Date(ms + 10800000).toISOString().slice(0, 10);
const digest = (a) => crypto.subtle.digest("SHA-256", a);
const hex = (a) =>
  [...new Uint8Array(a)].map((n) => n.toString(16).padStart(2, "0")).join("");

async function archive(env, name, now) {
  const key = "daily/" + name + "/" + day(now) + ".json";
  const existing = await env.VAULT.head(key);
  let sum = existing?.checksums?.sha256;
  if (!existing) {
    const db = env[name];
    const tables = expected[name].split(" ").filter((t) => !["intents", "lab_event_dedupe"].includes(t));
    const [structure, ...pages] = await db.batch([
      db.prepare(schema),
      ...tables.map((t) => {
        const series = ["qr_daily", "usage_daily", "activity_hourly", "lab_daily", "lab_topic_daily", "lab_design_daily", "lab_quality_daily"].includes(t);
        const stmt = db.prepare(
          'SELECT * FROM "' +
            t +
            '"' +
            (series ? " WHERE day BETWEEN ? AND ?" : "") +
            " LIMIT 30001",
        );
        return series ? stmt.bind(day(now - 2 * 86400000), day(now)) : stmt;
      }),
    ]);
    const found = structure.results
      .filter((r) => r.type === "table")
      .map((r) => r.name)
      .sort();
    if (
      !structure.success ||
      found.join(" ") !== expected[name].split(" ").sort().join(" ") ||
      pages.length !== tables.length ||
      pages.some((p) => !p.success || p.results.length > 30000)
    )
      throw Error("Unexpected schema or incomplete snapshot");
    const raw = new TextEncoder().encode(
      JSON.stringify({
        format: 1,
        environment: "production",
        source: name,
        created: new Date(now).toISOString(),
        schema: structure.results,
        tables: Object.fromEntries(tables.map((t, i) => [t, pages[i].results])),
      }),
    );
    if (raw.length > 6000000) throw Error("Snapshot exceeds safe size");
    sum = await digest(raw);
    await env.VAULT.put(key, raw, {
      onlyIf: { etagDoesNotMatch: "*" },
      sha256: sum,
      httpMetadata: {
        cacheControl: "private, no-store",
        contentType: "application/json",
      },
    });
  }
  const copy = await env.VAULT.get(key);
  if (
    !copy ||
    !sum ||
    copy.size < 1 ||
    copy.size > 6000000 ||
    hex(await digest(await copy.arrayBuffer())) !== hex(sum)
  )
    throw Error("Snapshot verification failed");
  return key;
}
export async function backup(env, now) {
  if (
    env.ENVIRONMENT !== "production" ||
    !Number.isSafeInteger(now) ||
    now < 1700000000000
  )
    throw Error("environment");
  const marker = "daily/verified/" + day(now) + ".txt";
  if ((await env.VAULT.head(marker))?.checksums?.sha256) return "verified";
  const keys = [];
  for (const name of Object.keys(expected))
    keys.push(await archive(env, name, now));
  const cleanup = await env.QR.prepare("DELETE FROM qr_daily WHERE day < ?")
    .bind(day(now - 89 * 86400000))
    .run();
  if (!cleanup.success) throw Error("Retention failed");
  const bytes = new TextEncoder().encode(keys.join("\n"));
  await env.VAULT.put(marker, bytes, {
    onlyIf: { etagDoesNotMatch: "*" },
    sha256: await digest(bytes),
  });
  return "saved";
}
export default {
  async scheduled(event, env) {
    await backup(env, event.scheduledTime);
  },
};
