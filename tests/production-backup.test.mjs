import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { local } from "./local.mjs";
import worker, { backup } from "../release/production-backup.mjs";
test("Private daily snapshots, read-back verification and Kuwait QR retention", async (t) => {
  const { db, mf: catalog } = await local({ seed: false });
  t.after(() => catalog.dispose());
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      host: "127.0.0.1",
      workers: [
        {
          name: "ops",
          modules: true,
          script: "export default {}",
          compatibilityDate: "2026-12-01",
          d1Databases: ["ACTIVITY", "QR"],
          r2Buckets: ["VAULT"],
        },
      ],
    }),
  );
  t.after(() => mf.dispose());
  const env = {
    ENVIRONMENT: "production",
    CATALOG: db,
    VAULT: await mf.getR2Bucket("VAULT"),
  };
  for (const name of ["ACTIVITY", "QR"]) {
    const d = (env[name] = await mf.getD1Database(name));
    for (const s of readFileSync(
      "deploy/" + name.toLowerCase() + "-schema.sql",
      "utf8",
    )
      .split(";")
      .filter((x) => x.trim()))
      await d.prepare(s).run();
  }
  for (const sql of readFileSync("deploy/lesson-banners.sql", "utf8")
    .split(";")
    .filter((x) => x.trim()))
    await env.ACTIVITY.prepare(sql).run();
  const ms = Date.parse("2026-12-28T21:30:00Z");
  assert.equal(worker.fetch, undefined);
  await assert.rejects(backup({ ...env, ENVIRONMENT: "staging" }, ms));
  await env.QR.exec(
    "INSERT INTO qr_daily VALUES ('2026-09-29','/',0,'','',2), ('2026-10-01','/',0,'','',3), ('2026-12-28','/',0,'','',5)",
  );
  await assert.rejects(
    backup(
      {
        ...env,
        VAULT: {
          head: async () => null,
          put: async () => {},
          get: async () => null,
        },
      },
      ms,
    ),
    /verification/,
  );
  assert.equal(
    await env.QR.prepare("SELECT count(*) n FROM qr_daily").first("n"),
    3,
  );
  assert.equal(await backup(env, ms), "saved");
  assert.equal(await backup(env, ms + 10000), "verified");
  const keys = (await env.VAULT.list()).objects;
  assert.equal(keys.length, 4);
  const get = async (n) =>
    (await env.VAULT.get("daily/" + n + "/2026-12-29.json")).json();
  const snapshot = await get("CATALOG");
  assert.ok(snapshot.schema.length > 10);
  assert.ok(!Object.hasOwn(snapshot.tables, "intents"));
  assert.equal((await get("QR")).tables.qr_daily[0].hits, 5);
  assert.equal(
    await env.QR.prepare("SELECT SUM(hits) n FROM qr_daily").first("n"),
    8,
  );
  const activity = await get("ACTIVITY");
  assert.equal(activity.tables.usage_daily.length, 0);
  assert.ok(Array.isArray(activity.tables.lesson_banners));
});
