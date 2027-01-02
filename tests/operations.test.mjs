import { test } from "node:test";
import assert from "node:assert/strict";
import { local, id, key } from "./local.mjs";
import { parseName } from "../worker/storage.ts";

async function fixture(t) {
  const x = await local();
  t.after(() => x.mf.dispose());
  const { mf, db, origin, token } = x;
  await db.exec(
    "INSERT INTO admins(subject,role,active) VALUES('support','support',1),('inactive','owner',0)",
  );
  const request = async (role, path, body) =>
    mf.dispatchFetch(origin + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Cf-Access-Jwt-Assertion": await token(role),
        Origin: origin,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const admin = (role, action, body) =>
    request(role, "/api/v1/admin/" + action, body);
  return { ...x, request, admin };
}
test("each role gets its permitted actions only and disabled accounts lose access", async (t) => {
  const { admin, request, db } = await fixture(t);
  const perms = {
    owner: [
      "analytics",
      "catalog",
      "sync",
      "withdraw",
      "reports",
      "settings",
      "audit",
      "lab",
      "knowledge",
      "alerts",
      "export",
      "qr",
      "lab_review",
      "lab_settings",
    ],
    analyst: ["analytics", "lab", "knowledge", "alerts", "export", "qr"],
    catalog: ["catalog", "sync", "knowledge"],
    support: ["reports", "alerts"],
    reviewer: ["catalog", "review", "approve", "knowledge", "lab_review"],
    publisher: ["catalog", "publish", "withdraw"],
  };
  for (const [role, actions] of Object.entries(perms)) {
    const { actions: provided } = await (await admin(role, "overview")).json();
    assert.deepEqual(provided.sort(), ["overview", ...actions].sort(), role);
    for (const action of [
      "analytics",
      "catalog",
      "reports",
      "settings",
      "audit",
    ])
      assert.equal(
        (await admin(role, action)).status,
        actions.includes(action) ? 200 : 403,
        role + " " + action,
      );
    for (const action of [
      "settings",
      "sync",
      "review",
      "approve",
      "publish",
      "withdraw",
    ])
      if (!actions.includes(action))
        assert.equal(
          (await admin(role, action, { version: 1, enabled: true })).status,
          403,
          role + " " + action,
        );
  }
  assert.equal((await admin("inactive", "overview")).status, 403);
  assert.equal((await admin("analyst", "analytics", {})).status, 405);
  assert.equal((await request("owner", "/admin/unknown")).status, 404);
  assert.equal((await request("owner", "/admin/", {})).status, 405);
  assert.equal(await db.prepare("SELECT COUNT(*) n FROM audit").first("n"), 0);
});
test("only positive numeric versions can be reviewed and the audit trail records committed changes", async (t) => {
  const { admin } = await fixture(t);
  for (const version of [true, "1", [1], 0, 1.5, null])
    assert.equal(
      (await admin("reviewer", "review", { version, evidence: "check" }))
        .status,
      400,
    );
  const entry = { version: 1, evidence: "check" };
  for (const [role, action, status] of [
    ["reviewer", "review", 200],
    ["reviewer", "review", 409],
    ["reviewer", "approve", 409],
    ["second", "review", 200],
    ["reviewer", "approve", 200],
    ["publisher", "publish", 200],
    ["owner", "withdraw", 200],
  ]) {
    assert.equal(
      (await admin(role, action, entry)).status,
      status,
      role + " " + action,
    );
  }
  const audit = await (await admin("owner", "audit")).json();
  assert.deepEqual(
    audit.map((x) => [x.actor, x.action, x.target, x.result]),
    [
      ["owner", "withdraw", "1", "ok"],
      ["publisher", "publish", "1", "ok"],
      ["reviewer", "approve", "1", "ok"],
      ["second", "review", "1", "ok"],
      ["reviewer", "review", "1", "ok"],
    ],
  );
});
test("daily analytics compare adjacent Kuwait days and filter versions and ranks consistently", async (t) => {
  const { admin, db } = await fixture(t);
  await db.exec(
    "INSERT INTO metrics VALUES ('2026-02-26T20',1,'book_open',64),('2026-02-26T21',1,'book_open',2),('2026-02-27T20',1,'book_open',3),('2026-02-27T21',1,'book_open',5),('2026-02-28T20',1,'book_open',7),('2026-02-28T21',1,'book_open',32),('2026-02-28T10',0,'page_view',100)",
  );
  const stats = (q) => admin("analyst", "analytics?" + q);
  const day = "from=2026-02-28&to=2026-02-28";
  const data = await (
    await stats(day + "&grade=12&subject=physics&track=science&semester=1")
  ).json();
  assert.deepEqual(data.rows, [
    { event: "book_open", current: 12, previous: 5, diff: 7, percent: 1.4 },
  ]);
  assert.equal(data.ranking[0].opens, 12);
  for (const filter of [
    "grade=11",
    "subject=math",
    "track=literary",
    "semester=2",
  ]) {
    const result = await (await stats(day + "&" + filter)).json();
    assert.deepEqual(result.rows, []);
    assert.deepEqual(result.ranking, []);
  }
  for (const q of [
    "from=2026-02-29",
    "from=2026-02-28&to=2026-02-27",
    "to=2026-02-30",
    "from=2026-01-01&to=2026-05-01",
    day + "&grade=12&grade=11",
  ])
    assert.equal((await stats(q)).status, 400, q);
});
test("failed full downloads count once per intent, independently of HEAD, preview and range requests", async (t) => {
  const { publish, db, bucket, mf, origin, request, data } = await fixture(t);
  await publish();
  const intent = crypto.randomUUID(),
    body = { id, version: 1, intent };
  assert.equal((await request("analyst", "/api/v1/intents", body)).status, 200);
  const url = origin + "/api/v1/books/" + id + "/download?intent=" + intent;
  const totals = async () =>
    (await db.prepare("SELECT event,total FROM metrics ORDER BY event").all())
      .results;
  await bucket.delete(key);
  for (const [path, opts] of [
    [url, { method: "HEAD" }],
    [url, { headers: { Range: "bytes=0-2" } }],
    [url.replace("download", "preview"), {}],
    [url.split("?")[0], {}],
  ])
    assert.equal((await mf.dispatchFetch(path, opts)).status, 404);
  assert.deepEqual(await totals(), [{ event: "download_requested", total: 1 }]);
  for (let i = 0; i < 2; i++)
    assert.equal((await mf.dispatchFetch(url)).status, 404);
  await bucket.put(key, data);
  assert.equal((await mf.dispatchFetch(url)).status, 200);
  assert.deepEqual(await totals(), [
    { event: "download_failed", total: 1 },
    { event: "download_requested", total: 1 },
  ]);
});
test("legacy literary names below grade 11 cannot be classified", () => {
  assert.equal(parseName("maths-9-lit-s1-inpage-solved-smart150.pdf"), null);
});
test("blank verification fields cannot authorize distribution or keep a book live", async (t) => {
  const { db, publish } = await fixture(t);
  await publish();
  for (const [table, field] of [
    ["versions", "edition_checked"],
    ["versions", "preview_checked"],
    ["sources", "checked_at"],
    ["versions", "rights_ref"],
    ["books", "edition"],
    ["reviews", "evidence"],
  ]) {
    const set = (v) =>
      db
        .prepare("UPDATE " + table + " SET " + field + "=?")
        .bind(v)
        .run();
    await set(" \t ");
    assert.equal(
      await db.prepare("SELECT count(*) n FROM live").first("n"),
      0,
      field,
    );
    await set("verified");
    assert.equal(
      await db.prepare("SELECT count(*) n FROM live").first("n"),
      1,
      field,
    );
  }
});

test("first successful partial download counts once across ranges and a full retry", async (t) => {
  const { publish, db, request, mf, origin } = await fixture(t);
  await publish();
  const intent = crypto.randomUUID();
  const task = await request("analyst", "/api/v1/intents", {
    id,
    version: 1,
    intent,
  });
  assert.equal(task.status, 200);
  const url = origin + "/api/v1/books/" + id + "/download?intent=" + intent;
  const count = () =>
    db
      .prepare(
        "SELECT coalesce(sum(total),0) n FROM metrics WHERE event='download_response_success'",
      )
      .first("n");
  assert.equal((await mf.dispatchFetch(url, { method: "HEAD" })).status, 200);
  assert.equal(await count(), 0);
  for (const range of ["bytes=0-4", "bytes=5-9", "bytes=0-4"]) {
    const response = await mf.dispatchFetch(url, { headers: { Range: range } });
    assert.equal(response.status, 206);
    assert.equal((await response.arrayBuffer()).byteLength, 5);
    assert.equal(await count(), 1);
  }
  assert.equal((await mf.dispatchFetch(url)).status, 200);
  assert.equal(await count(), 1);
});
