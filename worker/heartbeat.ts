// Only the private scheduler writes this fixed key. No payload crosses the
// boundary between the backup vault and the student Worker.
const key = "staging.ops.v1";
const grace = 35 * 60_000; // Two missed 15-minute ticks plus five minutes.
export async function recordTick(db: D1Database, time: number, ok: boolean) {
  if (!Number.isSafeInteger(time) || time <= 0) throw Error("invalid tick");
  // Keep the newest scheduled time even if two invocations finish out of order.
  const result = await db
    .prepare(
      "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE ABS(CAST(settings.value AS INTEGER)) < ?",
    )
    .bind(key, String(ok ? time : -time), time)
    .run();
  if (!result.success) throw Error("heartbeat");
}
export async function healthy(db: D1Database, now: number) {
  try {
    const value = await db
      .prepare("SELECT value FROM settings WHERE key=?")
      .bind(key)
      .first<string>("value");
    if (typeof value !== "string" || !/^[0-9]{13}$/.test(value)) return false;
    const age = now - Number(value);
    return age >= 0 && age < grace;
  } catch {
    return false;
  }
}
