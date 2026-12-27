import { test } from "node:test";
import assert from "node:assert/strict";
import { local, id, key } from "./local.mjs";
import { parseName, range } from "../worker/storage.ts";
test("filenames and strict ranges", () => {
  assert.equal(
    parseName("maths-12-lit-s1-inpage-solved-smart150.pdf").subject,
    "math",
  );
  assert.equal(
    parseName("physics-12-s1-inpage-solved-smart150.pdf").track,
    null,
  );
  assert.equal(parseName("incoming/../physics.pdf"), null);
  assert.equal(parseName(key).edition, "e1");
  assert.deepEqual(range("bytes=-5", 12), { offset: 7, length: 5 });
  for (const h of [
    "bytes=-0",
    "bytes=14-",
    "bytes=9-4",
    "bytes=0-2,4-6",
    "bytes=",
    "items=1-",
  ])
    assert.equal(range(h, 12), false);
});
test("local workerd + D1 + R2 + signed role tokens", async (t) => {
  const { mf, db, bucket, token, origin, data } = await local();
  t.after(() => mf.dispose());
  const root = "/api/v1/",
    book = root + "books/" + id,
    admin = root + "admin/";
  const get = (path, headers = {}, method = "GET") =>
    mf.dispatchFetch(origin + path, { headers, method });
  const post = (path, body, h = {}) =>
    mf.dispatchFetch(origin + path, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", ...h },
      body: JSON.stringify(body),
    });
  const auth = async (name, opts) => ({
    "Cf-Access-Jwt-Assertion": await token(name, opts),
  });
  const role = await auth("analyst"),
    publisher = await auth("publisher"),
    reviewer = await auth("reviewer");
  const review = { version: 1, evidence: "test" };
  await t.test("draft and restricted administration", async () => {
    for (const path of [book, book + "/preview", book + "/download"])
      assert.equal((await get(path)).status, 404);
    for (const h of [
      {},
      await auth("owner", { aud: "other" }),
      await auth("owner", { exp: "-1h" }),
      await auth("owner", { iss: "https://invalid.example" }),
      await auth("unknown"),
    ])
      assert.equal((await get(admin + "overview", h)).status, 403);
    assert.equal((await get(admin + "analytics", role)).status, 200);
    for (const action of [
      "sync",
      "publish",
      "settings",
      "withdraw",
      "approve",
      "review",
    ])
      assert.equal((await post(admin + action, review, role)).status, 403);
    assert.equal(
      (
        await post(admin + "review", review, {
          ...reviewer,
          Origin: "https://invalid.example",
        })
      ).status,
      403,
    );
    assert.equal((await get(root + "books?grade=12x")).status, 400);
    assert.equal((await get(root + "books?q=%27%20OR%201")).status, 200);
  });
  await t.test("independent reviews and publication", async () => {
    assert.equal((await post(admin + "review", review, reviewer)).status, 200);
    assert.equal((await post(admin + "review", review, reviewer)).status, 409);
    assert.equal((await post(admin + "approve", review, reviewer)).status, 409);
    assert.equal(
      (await post(admin + "review", review, await auth("second"))).status,
      200,
    );
    assert.equal((await post(admin + "approve", review, reviewer)).status, 200);
    assert.equal((await get(book)).status, 404);
    assert.equal(
      (await post(admin + "publish", review, publisher)).status,
      200,
    );
    const response = await get(
      root + "search?grade=12&track=science&q=" + encodeURIComponent("فِيزْياء"),
    );
    const result = await response.json();
    assert.equal(result.items.length, 1);
    assert.doesNotMatch(
      JSON.stringify(result),
      /object_key|published\/|etag|rights_ref/,
    );
    assert.equal((await get(book + "/preview?v=2")).status, 404);
  });
  await t.test("bytes, private caching, reports and telemetry", async () => {
    const intent = crypto.randomUUID(),
      body = { id, version: 1, intent };
    for (let i = 0; i < 2; i++)
      assert.equal((await post(root + "intents", body)).status, 200);
    const url = book + "/download?intent=" + intent;
    assert.equal((await get(url, {}, "HEAD")).status, 200);
    for (let i = 0; i < 2; i++) {
      const part = await get(url, { Range: "bytes=0-4" });
      assert.equal(part.status, 206);
      assert.equal(
        part.headers.get("content-range"),
        "bytes 0-4/" + data.length,
      );
      assert.equal(await part.text(), "%PDF-");
      assert.match(part.headers.get("cache-control"), /no-store/);
    }
    assert.equal(
      (await get(book + "/preview", { Range: "bytes=9000000-" })).status,
      416,
    );
    const full = await get(book + "/preview");
    assert.deepEqual(new Uint8Array(await full.arrayBuffer()), data);
    const report = { ...body, page: 2, reason: "answer" };
    assert.equal(
      (await post(root + "reports", { ...report, page: 7 })).status,
      400,
    );
    assert.equal((await post(root + "reports", report)).status, 201);
    const metrics = await (
      await get(admin + "analytics?grade=12", role)
    ).json();
    assert.equal(metrics.ranking[0].downloads, 1);
    assert.deepEqual(
      metrics.rows.map((d) => [d.event, d.current]),
      [
        ["download_requested", 1],
        ["download_response_success", 1],
      ],
    );
    assert.equal(
      (await (await get(admin + "analytics?grade=11", role)).json()).rows
        .length,
      0,
    );
  });
  await t.test("withdrawal blocks direct URLs", async () => {
    assert.equal(
      (await post(admin + "withdraw", review, publisher)).status,
      200,
    );
    assert.equal(
      (await get(book + "/download", { Range: "bytes=0-4" })).status,
      404,
    );
    assert.equal((await get(book + "/preview", {}, "HEAD")).status, 404);
  });
  await t.test("dry-run, paged replay and immutable keys", async () => {
    const catalog = await auth("catalog");
    const count = () =>
      db.prepare("SELECT count(*) AS n FROM inventory").first("n");
    for (let i = 0; i < 21; i++)
      await bucket.put("incoming/missing-" + i + ".pdf", data);
    const run = async (body) =>
      (await post(admin + "sync", body, catalog)).json();
    await run({});
    assert.equal(await count(), 1);
    for (let i = 0; i < 2; i++) {
      const first = await run({ dryRun: false });
      assert.ok(first.next);
      await run({ dryRun: false, cursor: first.next });
      assert.equal(await count(), 22);
    }
    await bucket.put(key, "replacement");
    const { next } = await run({ dryRun: false });
    await run({ dryRun: false, cursor: next });
    assert.equal(await count(), 23);
    assert.equal(
      await db.prepare("SELECT state FROM inventory WHERE id=1").first("state"),
      "conflict",
    );
  });
});

test("staging restricts management even for a signed owner and excludes indexing", async (t) => {
  const { mf, origin, token, publish } = await local({ staging: true });
  t.after(() => mf.dispose());
  const access = {
    headers: { "Cf-Access-Jwt-Assertion": await token("owner") },
  };
  for (const path of [
    "/admin/",
    "/console/",
    "/api/v1/admin/overview",
    "/api/v1/admin/publish",
  ]) {
    const response = await mf.dispatchFetch(origin + path, access);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("X-Robots-Tag"), "noindex");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
  await publish();
  const catalog = await mf.dispatchFetch(origin + "/api/v1/books");
  assert.equal(catalog.status, 200);
  assert.equal(catalog.headers.get("X-Robots-Tag"), "noindex");
  // This published, local fixture is not one of the four approved staging samples.
  assert.equal((await catalog.json()).items.length, 0);
  for (const suffix of ["", "/preview", "/download"])
    assert.equal(
      (await mf.dispatchFetch(origin + "/api/v1/books/" + id + suffix)).status,
      404,
    );
  assert.deepEqual(
    await (await mf.dispatchFetch(origin + "/api/v1/subjects")).json(),
    [],
  );
  const sitemap = await mf.dispatchFetch(origin + "/sitemap.xml");
  assert.doesNotMatch(await sitemap.text(), /<loc>/);
  const robots = await mf.dispatchFetch(origin + "/robots.txt");
  assert.match(await robots.text(), /Disallow: \/$/);
});
