import { test } from "node:test";
import assert from "node:assert/strict";
import { local } from "./local.mjs";
import { saveDay } from "../worker/operations.ts";
import { verifyBackup } from "../scripts/verify-backup.mjs";

test("restore a near-limit staging snapshot and preserve it when later snapshots exceed either limit", async (t) => {
  const { mf, db, bucket } = await local({ staging: true, seed: false });
  t.after(() => mf.dispose());
  const env = { ENVIRONMENT: "staging", DB: db, VAULT: bucket };
  const now = Date.UTC(2026, 11, 29),
    day = 86400000;
  // Fill only isolated operational tables. No private fixtures or source files.
  await db
    .prepare(
      "WITH RECURSIVE rows(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM rows WHERE i<2500) INSERT INTO metrics SELECT strftime('%Y-%m-%dT%H','2026-01-01','+'||i||' hours'),0,'test',i FROM rows",
    )
    .run();
  await db
    .prepare(
      "INSERT INTO tasks(id, reason) SELECT total, printf('%0630d',total) FROM metrics",
    )
    .run();
  assert.equal(await saveDay(env, now), "stored");
  const key = "snapshots/2026-12-29.json";
  const first = await bucket.head(key);
  assert.ok(first.size > 1750000 && first.size <= 2000000);
  await db.exec("INSERT INTO metrics VALUES('extra',0,'test',1)");
  await assert.rejects(saveDay(env, now + day), /incomplete/);
  await db.exec("DELETE FROM metrics WHERE hour='extra'");
  await db.exec("UPDATE tasks SET reason=reason||printf('%0200d',id)");
  await assert.rejects(saveDay(env, now + 2 * day), /size/);
  const list = await bucket.list();
  assert.deepEqual(
    list.objects.map((o) => o.key),
    [key],
  );
  const data = Buffer.from(await (await bucket.get(key)).arrayBuffer());
  const sum = Buffer.from(first.checksums.sha256).toString("hex");
  const result = verifyBackup(data, sum);
  assert.equal(result.ok, true);
  assert.ok(result.rows >= 5000);
  t.diagnostic(
    "Synthetic snapshot verified: " +
      first.size +
      " bytes and " +
      result.rows +
      " rows",
  );
});
