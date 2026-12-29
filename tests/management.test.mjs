import test from "node:test";
import assert from "node:assert/strict";
import { managementBuild } from "../scripts/build-management.mjs";
import { local } from "./local.mjs";

test("isolated owner management behind Access without file bindings", async (t) => {
  const consoleScript = await managementBuild();
  const { mf, db, origin, token, bucket } = await local({
    consoleScript,
    seed: false,
  });
  t.after(() => mf.dispose());
  assert.equal(bucket, null);
  await db.exec(
    "INSERT INTO admins(subject, role) VALUES ('owner','owner'),('other','analyst')",
  );
  const jwt = await token("owner");
  const call = (path, assertion = jwt, opts = {}) =>
    mf.dispatchFetch(origin + path, {
      ...opts,
      headers: {
        ...(assertion ? { "Cf-Access-Jwt-Assertion": assertion } : {}),
        ...opts.headers,
      },
    });
  const api = "/api/v1/admin/";
  for (const assertion of [
    "",
    await token("other"),
    await token("unknown"),
    await token("owner", { aud: "staging" }),
    await token("owner", { exp: "-1h" }),
  ]) {
    for (const p of ["/", "/console.js", api + "analytics"]) {
      const res = await call(p, assertion);
      assert.equal(res.status, 403);
      assert.match(res.headers.get("cache-control"), /no-store/);
      assert.equal(await res.text(), "");
    }
  }
  assert.equal(
    (
      await mf.dispatchFetch("https://kuwaitibooks.com/", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      })
    ).status,
    403,
  );
  const res = await call("/");
  assert.equal(res.status, 200);
  assert.match(await res.text(), /إدارة المكتبة/);
  assert.match(
    res.headers.get("Content-Security-Policy"),
    /frame-ancestors 'none'/,
  );
  assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
  const { actions } = await (await call(api + "overview")).json();
  assert.deepEqual(actions, [
    "analytics",
    "catalog",
    "reports",
    "audit",
    "settings",
    "qr",
  ]);
  assert.equal((await call(api + "qr", "")).status, 403);
  assert.equal((await call(api + "qr", await token("other"))).status, 403);
  assert.equal((await call(api + "qr?days=365")).status, 400);
  assert.deepEqual(await (await call(api + "qr")).json(), { available: false });
  for (const path of ["publish", "sync", "review", "approve", "withdraw"]) {
    assert.equal((await call(api + path)).status, 404);
    assert.equal((await call(api + path, jwt, { method: "POST" })).status, 405);
  }
  assert.equal((await call("/api/v1/books")).status, 404);
  assert.equal((await call(api + "analytics?from=2026-02-30")).status, 400);
  assert.deepEqual((await (await call(api + "analytics")).json()).rows, []);
  await db.exec(
    "INSERT INTO metrics VALUES ('2026-12-28T21',0,'page_view',3),('2026-12-28T20',0,'page_view',2)",
  );
  assert.deepEqual(
    (await (await call(api + "analytics?from=2026-12-29&to=2026-12-29")).json())
      .rows,
    [{ event: "page_view", current: 3, previous: 2 }],
  );
  const change = (source) =>
    call(api + "settings", jwt, {
      method: "POST",
      body: JSON.stringify({ enabled: false }),
      headers: { Origin: source, "Content-Type": "application/json" },
    });
  assert.equal((await change("https://kuwaitibooks.com")).status, 403);
  assert.equal((await change(origin)).status, 200);
  const log = await (await call(api + "audit")).json();
  assert.equal(log.length, 1);
  assert.ok(!Object.hasOwn(log[0], "actor"));
  assert.equal(log[0].action, "settings");
  await db.exec("UPDATE admins SET active=0");
  assert.equal((await call("/")).status, 403);
});
