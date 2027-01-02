import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  kuwaitDay,
  parsePeriod,
  rate,
  delta,
  toCsv,
  trafficClass,
} from "../release/analytics-core.mjs";
import { summary, record } from "../release/activity.mjs";
import {
  validateLabEvent,
  recordLabEvent,
  labSummary,
  reserveAiQuota,
  settleAiQuota,
  aiHealth,
  labEventEndpoint,
} from "../release/lab-events.mjs";
import { knowledgeInventory } from "../release/lab-knowledge.mjs";

// Minimal D1-shaped adapter over an isolated in-memory SQLite database.
function fakeDb() {
  const sqlite = new DatabaseSync(":memory:");
  const schema =
    readFileSync("deploy/activity-schema.sql", "utf8") +
    "\nCREATE TABLE IF NOT EXISTS lesson_banners(id INTEGER PRIMARY KEY);";
  sqlite.exec(schema);
  const wrap = (sql) => ({
    args: [],
    bind(...args) {
      this.args = args;
      return this;
    },
    async run() {
      const r = sqlite.prepare(sql).run(...this.args);
      return { meta: { changes: Number(r.changes) } };
    },
    async first(col) {
      const row = sqlite.prepare(sql).get(...this.args);
      return col ? row?.[col] : row;
    },
    async all() {
      return { results: sqlite.prepare(sql).all(...this.args) };
    },
  });
  return {
    sqlite,
    prepare: wrap,
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    },
  };
}
const uuid = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");

test("Kuwait day boundaries and default today period", () => {
  // 2027-01-02 00:00 Kuwait = 2027-01-01 21:00 UTC.
  assert.equal(kuwaitDay(Date.parse("2027-01-01T20:59:59Z")), "2027-01-01");
  assert.equal(kuwaitDay(Date.parse("2027-01-01T21:00:00Z")), "2027-01-02");
  const now = Date.parse("2027-01-02T10:00:00Z");
  const today = parsePeriod(new URLSearchParams(), now);
  assert.deepEqual(
    [today.kind, today.from, today.to],
    ["today", "2027-01-02", "2027-01-02"],
  );
  assert.deepEqual(today.previous, { from: "2027-01-01", to: "2027-01-01" });
  const week = parsePeriod(new URLSearchParams("period=7d"), now);
  assert.deepEqual(
    [week.from, week.to, week.includesToday],
    ["2026-12-27", "2027-01-02", true],
  );
  assert.throws(() => parsePeriod(new URLSearchParams("period=bogus"), now));
  assert.throws(() =>
    parsePeriod(new URLSearchParams("from=2027-02-30&to=2027-03-01"), now),
  );
});

test("yesterday 100, today 7, combined period 107; zero vs unavailable", async () => {
  const db = fakeDb();
  const now = Date.parse("2027-01-02T10:00:00Z"); // 13:00 Kuwait
  db.sqlite.exec(
    `INSERT INTO usage_daily VALUES('2027-01-01','',0,'','','page_view',100);
     INSERT INTO usage_daily VALUES('2027-01-02','',0,'','','page_view',7);`,
  );
  const today = await summary(db, new URLSearchParams(), now);
  assert.equal(today.rows[0].current, 7);
  assert.equal(today.rows[0].previous, 100);
  assert.equal(today.daily.length, 1);
  const both = await summary(
    db,
    new URLSearchParams("from=2027-01-01&to=2027-01-02"),
    now,
  );
  assert.equal(both.rows[0].current, 107);
  assert.deepEqual(
    both.daily.map((d) => d.page_view),
    [100, 7],
  );
  const empty = await summary(
    db,
    new URLSearchParams("period=yesterday"),
    Date.parse("2027-01-05T10:00:00Z"),
  );
  assert.equal(empty.rows.length, 0); // healthy source, no events
  assert.equal(empty.daily[0].unavailable, false);
  const before = await summary(
    db,
    new URLSearchParams("from=2026-12-01&to=2026-12-02"),
    now,
  );
  assert.equal(before.daily[0].unavailable, true); // before coverage
  assert.equal(rate(1, 0), null);
  assert.deepEqual(delta(7, 0), { diff: 7, percent: null });
});

test("traffic classification, GPC/DNT and bot separation in record()", async () => {
  assert.equal(
    trafficClass(new Headers({ "User-Agent": "Googlebot/2.1" })),
    "automated",
  );
  assert.equal(trafficClass(new Headers()), "unclassified");
  assert.equal(
    trafficClass(new Headers({ "User-Agent": "Mozilla/5.0 Chrome/120" })),
    "qualified",
  );
  const db = fakeDb();
  const env = {
    ENVIRONMENT: "production",
    ACTIVITY_ENABLED: "true",
    ACTIVITY_DB: db,
  };
  const html = () =>
    new Response("<html></html>", {
      headers: { "Content-Type": "text/html" },
    });
  const now = Date.parse("2027-01-02T10:00:00Z");
  await record(
    new Request("https://kuwaitibooks.com/", {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120" },
    }),
    env,
    html(),
    now,
  );
  await record(
    new Request("https://kuwaitibooks.com/", {
      headers: { "User-Agent": "Googlebot/2.1" },
    }),
    env,
    html(),
    now,
  );
  await record(
    new Request("https://kuwaitibooks.com/", {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120", "Sec-GPC": "1" },
    }),
    env,
    html(),
    now,
  );
  const daily = db.sqlite
    .prepare("SELECT total FROM usage_daily WHERE event='page_view'")
    .get();
  assert.equal(daily.total, 1); // qualified only, GPC honoured
  const hourly = db.sqlite
    .prepare(
      "SELECT traffic_class,total FROM activity_hourly WHERE metric='page_view' ORDER BY traffic_class",
    )
    .all();
  assert.deepEqual(
    hourly.map((r) => [r.traffic_class, r.total]),
    [
      ["automated", 1],
      ["qualified", 1],
    ],
  );
});

test("lab events: dedupe, types, export cohort, midnight split, privacy", async () => {
  const db = fakeDb();
  const beforeMidnight = Date.parse("2027-01-01T20:59:00Z"); // 23:59 Kuwait
  const afterMidnight = Date.parse("2027-01-01T21:01:00Z"); // 00:01 Kuwait
  const dims = {
    grade: 12,
    track: "science",
    subject: "biology",
    semester: 1,
    documentType: "report",
    pages: 2,
    templateId: "layout-0",
    lessonId: "g12-biology-l0",
    sourceKind: "knowledge",
  };
  const draft = uuid(1);
  await recordLabEvent(
    db,
    validateLabEvent({
      event: "generation_requested",
      op: uuid(2),
      ...dims,
    }),
    beforeMidnight,
  );
  await recordLabEvent(
    db,
    validateLabEvent({
      event: "generation_success",
      op: uuid(3),
      draft,
      hasDefaultImage: true,
      ...dims,
    }),
    beforeMidnight,
  );
  // Duplicate retry of the same operation counts once.
  const dup = await recordLabEvent(
    db,
    validateLabEvent({
      event: "generation_success",
      op: uuid(3),
      draft,
      ...dims,
    }),
    beforeMidnight,
  );
  assert.equal(dup.counted, false);
  // Export after midnight belongs to the new day; conversion cohort stays
  // attributed to the generation day and counts once across formats.
  for (const [i, format] of [
    [4, "pdf"],
    [5, "docx"],
  ]) {
    await recordLabEvent(
      db,
      validateLabEvent({
        event: "export_ready",
        op: uuid(i),
        draft,
        format,
        ...dims,
      }),
      afterMidnight,
    );
  }
  await recordLabEvent(
    db,
    validateLabEvent({
      event: "image_replaced",
      op: uuid(6),
      draft,
      ...dims,
    }),
    afterMidnight,
  );
  const jan1 = await labSummary(
    db,
    new URLSearchParams("from=2027-01-01&to=2027-01-01"),
    afterMidnight,
  );
  assert.equal(jan1.totals.generation_success, 1);
  assert.equal(jan1.totals.generated_report, 1);
  assert.equal(jan1.totals.export_conversion_first, 1);
  assert.equal(jan1.totals.export_ready, undefined);
  const jan2 = await labSummary(
    db,
    new URLSearchParams("from=2027-01-02&to=2027-01-02"),
    afterMidnight,
  );
  assert.equal(jan2.totals.export_ready, 2); // two files, one draft
  assert.equal(
    jan2.byFormat.find((r) => r.format === "pdf" && r.metric === "export_ready")
      .total,
    1,
  );
  assert.equal(jan2.totals.generation_success, undefined);
  // Student data is rejected by construction.
  for (const payload of [
    { event: "lab_open", pupil: "اسم" },
    { event: "lab_open", group: "12/1" },
    { event: "lab_open", topic: "نص حر" },
    { event: "lab_open", grade: 13 },
    { event: "bogus" },
    { event: "lab_open", op: uuid(20), grade: 12, subject: "not-a-subject" },
    {
      event: "lab_open",
      op: uuid(21),
      grade: 12,
      subject: "biology",
      lessonId: "g12-biology-l99999",
    },
    { event: "lab_open", op: uuid(22), templateId: "student-name" },
    { event: "lab_open", op: uuid(23), sourceKind: "ai" },
  ])
    assert.throws(() => validateLabEvent(payload));
  const stored = JSON.stringify(
    db.sqlite.prepare("SELECT * FROM lab_daily").all(),
  );
  assert.doesNotMatch(stored, /12\/1|pupil|topic/);
});

test("lab endpoint honours GPC, origin and feature switches", async () => {
  const db = fakeDb();
  const env = {
    ENVIRONMENT: "production",
    ACTIVITY_ENABLED: "true",
    ACTIVITY_DB: db,
    REPORT_LIMIT: { limit: async () => ({ success: true }) },
  };
  const make = (headers, body) => {
    const text = JSON.stringify(body);
    return new Request("https://kuwaitibooks.com/api/v1/lab/events", {
      method: "POST",
      headers: {
        Origin: "https://kuwaitibooks.com",
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
        "Content-Length": String(text.length),
        "User-Agent": "Mozilla/5.0 Chrome/120",
        ...headers,
      },
      body: text,
    });
  };
  const body = { event: "lab_open", op: uuid(10), grade: 12 };
  assert.equal((await labEventEndpoint(make({}, body), env)).status, 204);
  assert.equal(
    (
      await labEventEndpoint(
        make({ "Sec-GPC": "1" }, { ...body, op: uuid(11) }),
        env,
      )
    ).status,
    204,
  );
  assert.equal(
    db.sqlite
      .prepare("SELECT SUM(total) t FROM lab_daily WHERE metric='lab_open'")
      .get().t,
    1,
  );
  assert.equal(
    (
      await labEventEndpoint(
        make({ Origin: "https://evil.example" }, body),
        env,
      )
    ).status,
    403,
  );
  db.sqlite.exec("UPDATE lab_settings SET value='0' WHERE key='lab_enabled'");
  assert.equal(
    (await labEventEndpoint(make({}, { ...body, op: uuid(12) }), env)).status,
    503,
  );
});

test("AI quota is atomic and fail-closed; cost stays unavailable", async () => {
  const db = fakeDb();
  const now = Date.parse("2027-01-02T10:00:00Z");
  // AI off by default: reservation refused, nothing spent.
  assert.equal((await reserveAiQuota(db, 1, now)).ok, false);
  db.sqlite.exec(
    `UPDATE lab_settings SET value='1' WHERE key='lab_ai';
     UPDATE lab_settings SET value='3' WHERE key='lab_ai_daily_limit';`,
  );
  const attempts = await Promise.all([
    reserveAiQuota(db, 2, now),
    reserveAiQuota(db, 2, now),
    reserveAiQuota(db, 1, now),
  ]);
  assert.equal(attempts.filter((a) => a.ok).length, 2); // 2+1 of limit 3
  await settleAiQuota(db, "2027-01-02", 2, 2);
  const health = await aiHealth(db, now);
  assert.equal(health.used, 2);
  assert.equal(health.remaining, 0);
  assert.equal(health.status, "exhausted");
  assert.equal(health.cost, null);
  assert.equal(health.costStatus, "unavailable");
});

test("CSV escaping and knowledge inventory are real, not estimated", () => {
  const csv = toCsv(
    ["day", "event", "total"],
    [
      ["2027-01-02", "=SUM(A1:A2)", 7],
      ["2027-01-02", 'a"b', 1],
    ],
  );
  assert.match(csv, /'=SUM/);
  assert.match(csv, /"a""b"/);
  const inv = knowledgeInventory();
  assert.ok(inv.subjects >= 100);
  assert.ok(inv.lessons > 500);
  assert.ok(inv.axes > 3000);
  assert.equal(inv.finallyApproved, 0);
  assert.equal(inv.priorityGrades[0].grade, 12);
  assert.equal(inv.colorCombinations, 100);
});

test("Explicit custom period and all-time include the correct Kuwait dates, including empty days", async () => {
  const db = fakeDb(),
    now = Date.parse("2027-01-05T13:30:00Z");
  const query = new URLSearchParams(
    "period=custom&from=2027-01-02&to=2027-01-04",
  );
  assert.equal(parsePeriod(query, now).days, 3);
  for (const q of [
    "period=today&to=2027-01-02",
    "period=custom&from=2027-01-05&to=2027-01-04",
    "period=custom&to=2027-01-06",
  ])
    assert.throws(() => parsePeriod(new URLSearchParams(q), now));
  await recordLabEvent(
    db,
    validateLabEvent({ event: "lab_open", op: uuid(123) }),
    Date.parse("2027-01-03T21:00:00Z"),
  );
  const all = await labSummary(db, new URLSearchParams("period=all"), now);
  assert.equal(all.period.from, "2027-01-02");
  assert.equal(all.daily.length, 4);
  assert.equal(all.daily[2].lab_open, 1);
  const prior = await labSummary(
    db,
    new URLSearchParams("period=custom&to=2027-01-01"),
    now,
  );
  assert.equal(prior.available, false);
  const range = await labSummary(db, query, now);
  assert.equal(range.daily.length, 3);
  assert.equal(range.totals.lab_open, 1);
});
test("Parallel generation receipts count each operation once and keep the draft local", async () => {
  const db = fakeDb(),
    now = Date.parse("2027-01-03T20:59:59Z");
  await Promise.all(
    Array.from({ length: 36 }, (_, i) =>
      recordLabEvent(
        db,
        validateLabEvent({
          event: "generation_success",
          op: uuid(1000 + (i % 12)),
          documentType: "project",
          grade: 11,
          subject: "french",
          track: "literary",
          sourceKind: "knowledge",
        }),
        now,
      ),
    ),
  );
  assert.equal(
    (
      await labSummary(
        db,
        new URLSearchParams("period=today&grade=11&documentType=project"),
        now,
      )
    ).generated,
    12,
  );
  assert.equal(
    (await labSummary(db, new URLSearchParams("period=today"), now + 1000))
      .generated,
    0,
  );
});
