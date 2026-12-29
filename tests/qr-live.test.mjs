import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { managementBuild } from "../scripts/build-management.mjs";
import { studyBuild } from "../scripts/build-study.mjs";
import { local } from "./local.mjs";
test("QR series are isolated from management and count only tagged navigations", async (t) => {
  const { mf, db, token, origin } = await local({
    consoleScript: await managementBuild(),
    seed: false,
    qrTest: true,
  });
  t.after(() => mf.dispose());
  const qr = await mf.getD1Database("QR_DB");
  await qr.prepare(readFileSync("deploy/qr-schema.sql", "utf8")).run();
  await db.exec("INSERT INTO admins(subject,role) VALUES('owner','owner')");
  const api = origin + "/api/v1/admin/qr?days=";
  const headers = { "Cf-Access-Jwt-Assertion": await token("owner") };
  const report = async (days) =>
    (await mf.dispatchFetch(api + days, { headers })).json();
  assert.equal((await mf.dispatchFetch(api + 7)).status, 403);
  assert.equal((await report(7)).total, 0);
  const app = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const env = { QR_ENABLED: "true", ENVIRONMENT: "production", QR_DB: qr };
  const hit = (p, options = {}, e = env) =>
    app.fetch(new Request("https://kuwaitibooks.com" + p, options), e);
  const path = "/grades/12/science/biology";
  assert.equal((await hit(path)).status, 200);
  for (const h of [
    { Purpose: "prefetch" },
    { "Sec-Purpose": "prerender" },
    { "Sec-Fetch-Mode": "cors" },
    { "User-Agent": "ExampleBot/1.0" },
  ])
    assert.equal((await hit("/qr" + path, { headers: h })).status, 302);
  assert.equal((await report(30)).total, 0);
  assert.equal((await hit("/qr" + path)).status, 302);
  assert.equal((await report(7)).total, 1);
  assert.equal((await hit("/qr")).status, 302);
  assert.equal(
    (
      await hit(
        "/qr",
        {},
        {
          ...env,
          QR_DB: {
            prepare() {
              throw Error("unavailable");
            },
          },
        },
      )
    ).status,
    302,
  );
  for (const n of [7, 30, 90]) {
    const result = await report(n);
    assert.equal(result.total, 2);
    assert.equal(result.platform, 1);
    assert.deepEqual(result.grades, [{ grade: 12, hits: 1 }]);
  }
  assert.equal(
    await db
      .prepare("SELECT count(*) FROM sqlite_schema WHERE name='qr_daily'")
      .first("count(*)"),
    0,
  );
});
