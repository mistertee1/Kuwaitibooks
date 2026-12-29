import assert from "node:assert/strict";
import { test } from "node:test";
import { probe, annotations } from "../scripts/monitor-staging.mjs";
import { recordTick } from "../worker/heartbeat.ts";
import { local } from "./local.mjs";
import { restoreSamples } from "./stage-fixture.mjs";
import { execFileSync } from "node:child_process";

test("monitor keeps the URL fixed and emits no response body, URL, request or exception details", async () => {
  const log = [];
  const report = await probe(async (url, opts) => {
    assert.equal(
      new URL(url).origin,
      "https://kuwaiti-books-staging.eleensd.workers.dev",
    );
    assert.equal(opts.method, "GET");
    assert.equal(opts.redirect, "error");
    log.push(url);
    if (url.endsWith("/robots.txt")) throw Error("hidden-marker");
    return new Response("hidden-marker", { status: 503 });
  });
  assert.equal(log.length, 8);
  assert.equal(report.ok, false);
  const alerts = annotations(report);
  assert.equal(alerts.length, 8);
  assert.ok(alerts.every((s) => s.startsWith("::error title=")));
  assert.match(alerts[0], /home HTTP 503$/);
  assert.doesNotMatch(
    JSON.stringify([alerts, report]),
    /hidden-marker|https?:|demo-|intent=/,
  );
});

test("healthy probes pass, sample removal affects only the corresponding checks", async (t) => {
  execFileSync(process.execPath, ["scripts/staging-samples.mjs"]);
  const stage = await local({ staging: true, seed: false });
  t.after(() => stage.mf.dispose());
  await restoreSamples(stage);
  const request = (url, options) => {
    const { pathname, search } = new URL(url);
    if (pathname === "/")
      return new Response('<div class="staging-note"></div>', {
        headers: {
          "X-Robots-Tag": "noindex",
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    return stage.mf.dispatchFetch(stage.origin + pathname + search, {
      headers: options.headers,
    });
  };
  await recordTick(stage.db, Date.now() - 36 * 60_000, true);
  const stale = await probe(request);
  assert.equal(stale.ok, false);
  assert.deepEqual(annotations(stale), [
    "::error title=KuwaitiBooks staging::scheduler HTTP 503",
  ]);
  await recordTick(stage.db, Date.now(), true);
  const good = await probe(request);
  assert.deepEqual(annotations(good), []);
  assert.equal(good.ok, true);
  await stage.db.exec("UPDATE versions SET state='withdrawn' WHERE id=3");
  const r = await probe(request);
  assert.deepEqual(
    r.results.filter((x) => x.error).map((x) => x.name),
    ["catalogue", "range", "download"],
  );
  assert.equal(r.ok, false);
});
