import { test } from "node:test";
import assert from "node:assert/strict";
import { local } from "./local.mjs";
import { healthy, recordTick } from "../worker/heartbeat.ts";
import { tick, saveDay } from "../worker/operations.ts";
const path = "/.well-known/staging-check";
test("absent, failed, stale, malformed, future and out-of-order scheduler results fail closed", async (t) => {
  const { mf, origin, db } = await local({ staging: true, seed: false });
  t.after(() => mf.dispose());
  const check = async (status, options, query = "") => {
    const r = await mf.dispatchFetch(origin + path + query, options);
    assert.equal(r.status, status);
    assert.equal(await r.text(), "");
    assert.equal(r.headers.get("x-robots-tag"), "noindex");
    assert.match(r.headers.get("cache-control"), /no-store/);
  };
  const now = Date.now();
  await check(503);
  await recordTick(db, now - 35 * 60000, true);
  assert.equal(await healthy(db, now - 1), true);
  assert.equal(await healthy(db, now), false);
  await check(503);
  await recordTick(db, now - 1000, false);
  await recordTick(db, now - 2000, true);
  await check(503);
  await recordTick(db, now, true);
  await check(204);
  await check(404, { method: "POST" });
  await check(404, {}, "?at=0");
  await check(204);
  assert.equal(await healthy(db, now - 1), false);
  await db.exec(
    "UPDATE settings SET value='broken' WHERE key='staging.ops.v1'",
  );
  await check(503);
  assert.equal(await healthy({}, now), false);
});
test("a failed vault write never reports a healthy cycle", async (t) => {
  const { mf, db } = await local({ staging: true, seed: false });
  t.after(() => mf.dispose());
  const now = Date.now();
  const env = {
    DB: db,
    ENVIRONMENT: "staging",
    VAULT: {
      head: async () => ({ size: 1, checksums: {} }),
      put: async () => {
        throw Error("private detail");
      },
    },
    STUDENT: { fetch: async () => new Response(null, { status: 500 }) },
  };
  await assert.rejects(saveDay(env, now), /snapshot metadata/);
  await recordTick(db, now - 1, true);
  await assert.rejects(tick(env, now), /^Error: health write$/);
  assert.equal(await healthy(db, now), false);
});
