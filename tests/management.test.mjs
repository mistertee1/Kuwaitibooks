import { readFileSync } from "node:fs";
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
    "INSERT INTO admins(subject, role) VALUES ('owner','owner'),('other','analyst'),('support','support')",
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
    await token("unknown"),
    await token("owner", { aud: "staging" }),
    await token("owner", { exp: "-1h" }),
  ]) {
    for (const p of ["/", "/console.js", "/favicon.png", api + "analytics"]) {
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
  const markup = await res.text();
  assert.match(markup, /إدارة المكتبة/);
  assert.match(markup, /<link rel="icon" href="\/favicon.png" sizes="192x192"/);
  for (const name of [
    "favicon.png",
    "favicon-96x96.png",
    "favicon.ico",
    "apple-touch-icon.png",
  ]) {
    assert.ok(markup.includes('href="/' + name + '"'));
    const asset = await call("/" + name);
    assert.equal(asset.status, 200);
    assert.equal(
      asset.headers.get("content-type"),
      name.endsWith(".ico") ? "image/x-icon" : "image/png",
    );
    assert.match(asset.headers.get("x-robots-tag"), /noindex/);
    assert.deepEqual(
      Buffer.from(await asset.arrayBuffer()),
      readFileSync("public/" + name),
    );
  }
  assert.match(
    res.headers.get("Content-Security-Policy"),
    /frame-ancestors 'none'/,
  );
  assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
  const { actions } = await (await call(api + "overview")).json();
  assert.deepEqual(actions, [
    "analytics",
    "lab",
    "knowledge",
    "alerts",
    "export",
    "catalog",
    "reports",
    "audit",
    "settings",
    "qr",
    "lab_review",
    "lab_settings",
  ]);
  assert.equal((await call(api + "qr", "")).status, 403);
  // Analyst reads aggregates only: no settings, catalog, reports or audit.
  const analyst = await token("other");
  assert.equal((await call("/", analyst)).status, 200);
  assert.equal((await call(api + "analytics", analyst)).status, 200);
  assert.equal((await call(api + "lab/analytics", analyst)).status, 200);
  assert.equal((await call(api + "qr", analyst)).status, 200);
  for (const p of ["settings", "catalog", "reports", "audit", "lessons"])
    assert.equal((await call(api + p, analyst)).status, 403, p);
  assert.equal(
    (await call(api + "lab/settings", analyst, { method: "POST" })).status,
    403,
  );
  const support = await token("support");
  const restricted = await (await call(api + "overview", support)).json();
  assert.equal(restricted.today.activity, null);
  assert.deepEqual(restricted.today.lab, { available: false });
  assert.equal((await call(api + "lab/analytics", support)).status, 403);
  assert.equal((await call(api + "qr?days=1")).status, 200);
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
  const dayRows = (
    await (await call(api + "analytics?from=2026-12-29&to=2026-12-29")).json()
  ).rows;
  assert.equal(dayRows.length, 1);
  assert.equal(dayRows[0].event, "page_view");
  assert.equal(dayRows[0].current, 3);
  assert.equal(dayRows[0].previous, 2);
  assert.equal(dayRows[0].diff, 1);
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
