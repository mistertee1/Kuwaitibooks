import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { managementBuild } from "../scripts/build-management.mjs";
import { studyBuild } from "../scripts/build-study.mjs";
import { local } from "./local.mjs";
import { createHash } from "node:crypto";
import { files } from "../release/study-model.mjs";
test("Isolated activity, feedback and operator audit", async (t) => {
  const { mf, db, token, origin } = await local({
    consoleScript: await managementBuild(),
    seed: false,
    activityTest: true,
  });
  t.after(() => mf.dispose());
  const adb = await mf.getD1Database("ACTIVITY_DB");
  for (const sql of readFileSync("deploy/activity-schema.sql", "utf8")
    .split(";")
    .filter((s) => s.trim()))
    await adb.prepare(sql).run();
  await db.exec("INSERT INTO admins(subject,role) VALUES('owner','owner')");
  const admin = origin + "/api/v1/admin/",
    headers = { "Cf-Access-Jwt-Assertion": await token("owner") };
  const post = (origin, data) => {
    const body = JSON.stringify(data);
    return {
      method: "POST",
      body,
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(body)),
      },
    };
  };
  const api = async (p) =>
    (await mf.dispatchFetch(admin + p, { headers })).json();
  assert.equal((await mf.dispatchFetch(admin + "analytics")).status, 403);

  const s = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const raw = JSON.stringify({
    release: "study-s1",
    files: [...files.keys()].map((k) => [k, 8, "f".repeat(32)]),
  });
  const env = {
    ENVIRONMENT: "production",
    SEO_PUBLIC: "false",
    STUDY_PIN: createHash("sha256").update(raw).digest("hex"),
    STUDY: {
      get: async (k) =>
        k.startsWith("indexes/")
          ? {
              size: raw.length,
              arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
            }
          : { size: 8, etag: "f".repeat(32), body: "%PDF-1.7" },
    },
  };
  const root = "https://kuwaitibooks.com";

  Object.assign(env, {
    ACTIVITY_DB: adb,
    ACTIVITY_ENABLED: "true",
    REPORT_LIMIT: { limit: async () => ({ success: true }) },
  });
  const hit = async (p, options = {}, bindings = env) => {
    const jobs = [];
    options = {
      ...options,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        ...options.headers,
      },
    };
    const r = await s.fetch(new Request(root + p, options), bindings, {
      waitUntil(job) {
        jobs.push(job);
      },
    });
    await Promise.all(jobs);
    return r;
  };
  const slug = "memo/12/science/biology/solved",
    path = "/study/" + slug + "/";
  assert.doesNotMatch(await (await hit(path)).text(), /data-feedback/);
  assert.equal((await hit("/preview/" + slug)).status, 200);
  assert.equal(
    (await hit("/preview/" + slug, { headers: { Range: "bytes=2-4" } })).status,
    206,
  );
  assert.equal((await hit("/download/" + slug)).status, 200);
  assert.notEqual(
    (await hit("/download/" + slug, {}, { ...env, STUDY: null })).status,
    200,
  );
  const result = await api("analytics?grade=12&subject=biology");
  assert.deepEqual(
    Object.fromEntries(result.rows.map((r) => [r.event, r.current])),
    {
      book_open: 1,
      page_view: 1,
      preview_started: 1,
      download_requested: 2,
      download_response_success: 1,
    },
  );
  assert.equal(result.ranking[0].downloads, 1);
  assert.equal((await api("analytics?grade=11")).rows.length, 0);
  const data = { path, page: 2, reason: "مشكلة في العرض" };
  const report = (origin = root) => hit("/api/v1/reports", post(origin, data));
  assert.equal((await report()).status, 503);
  const request = post(origin, { enabled: true });
  Object.assign(request.headers, headers);
  assert.equal(
    (await mf.dispatchFetch(admin + "settings", request)).status,
    200,
  );
  assert.match(await (await hit(path)).text(), /data-feedback/);
  assert.equal((await report("https://wrong.invalid")).status, 403);
  assert.equal((await report()).status, 204);
  const reportRows = await api("reports");
  assert.equal(reportRows.length, 1);
  assert.equal(reportRows[0].version, slug);
  assert.equal(reportRows[0].page, 2);
  assert.equal(reportRows[0].reason, data.reason);
  assert.ok(reportRows[0].created);
  assert.equal((await api("audit"))[0].target, "reports");
  assert.equal(
    await db
      .prepare("SELECT count(*) FROM sqlite_schema WHERE name='usage_daily'")
      .first("count(*)"),
    0,
  );
});
