import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { local } from "./local.mjs";
import { healthy } from "../worker/heartbeat.ts";
import { saveDay, tick } from "../worker/operations.ts";
import { verifyBackup } from "../scripts/verify-backup.mjs";
import { createHash } from "node:crypto";
const now = Date.UTC(2026, 11, 29, 2);
test("daily private backup restores a clean DB and never exports transient identifiers", async (t) => {
  const stage = await local({ staging: true, seed: false });
  t.after(() => stage.mf.dispose());
  const { db, bucket } = stage;
  const env = { ENVIRONMENT: "staging", DB: db, VAULT: bucket };
  await assert.rejects(saveDay({ ...env, ENVIRONMENT: "production" }, now));
  await db.exec("INSERT INTO settings VALUES('test','kept')");
  assert.equal(await saveDay(env, now), "stored");
  await db.exec("UPDATE settings SET value='newer'");
  assert.equal(await saveDay(env, now + 1000), "exists");
  const snap = await bucket.get("snapshots/2026-12-29.json");
  const raw = await snap.text();
  assert.equal(
    createHash("sha256").update(raw).digest("hex"),
    Buffer.from(snap.checksums.sha256).toString("hex"),
  );
  const sum = Buffer.from(snap.checksums.sha256).toString("hex");
  assert.equal(verifyBackup(Buffer.from(raw), sum).ok, true);
  assert.throws(() => verifyBackup(Buffer.from(raw + " "), sum));
  assert.throws(() => verifyBackup(Buffer.from(raw), ""));
  const { schema, tables } = JSON.parse(raw);
  assert.equal(tables.intents, undefined);
  const db2 = new DatabaseSync(":memory:");
  t.after(() => db2.close());
  db2.exec("PRAGMA foreign_keys=ON; BEGIN");
  for (const row of schema) if (row.type === "table") db2.exec(row.sql);
  for (const [name, rows] of Object.entries(tables)) {
    for (const row of rows)
      db2
        .prepare(
          'INSERT INTO "' +
            name +
            '" VALUES(' +
            Object.keys(row)
              .map(() => "?")
              .join(",") +
            ")",
        )
        .run(...Object.values(row));
  }
  for (const row of schema) if (row.type !== "table") db2.exec(row.sql);
  db2.exec("COMMIT");
  assert.equal(
    db2.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(db2.prepare("PRAGMA foreign_key_check").all().length, 0);
  assert.equal(
    db2.prepare("SELECT value FROM settings WHERE key='test'").get().value,
    "kept",
  );
  assert.equal(db2.prepare("SELECT count(*) n FROM grades").get().n, 12);
  await db.exec("CREATE TABLE future(a INTEGER)");
  await assert.rejects(saveDay(env, now + 86400000), /schema/);
  assert.equal((await bucket.list()).objects.length, 1);
});
test("private scheduler detects an outage without saving response bodies or caller IDs", async (t) => {
  const { db, bucket, mf } = await local();
  t.after(() => mf.dispose());
  let fail = false;
  const env = {
    ENVIRONMENT: "staging",
    DB: db,
    VAULT: bucket,
    STUDENT: {
      fetch: async (url) => {
        const p = new URL(url).pathname;
        if (fail) throw Error("redact-this");
        return new Response(
          p === "/library/"
            ? "staging-note"
            : p === "/robots.txt"
              ? "Disallow: /"
              : JSON.stringify({ items: [1, 2, 3, 4] }),
          {
            status: p === "/admin/" ? 403 : 200,
            headers: {
              "x-robots-tag": "noindex",
              "x-frame-options": "DENY",
              "cache-control": "private,no-store",
            },
          },
        );
      },
    },
  };
  assert.equal((await tick(env, now)).ok, true);
  assert.equal(await healthy(db, now), true);
  fail = true;
  await assert.rejects(tick(env, now + 60000), /checks failed/);
  assert.equal(await healthy(db, now + 60000), false);
  const report = await (await bucket.get("health/last-error.json")).text();
  assert.ok(!JSON.parse(report).ok);
  assert.doesNotMatch(report, /redact-this|https:|intent|\.dev/);
});
