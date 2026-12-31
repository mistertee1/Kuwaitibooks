import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { searchEvent } from "../release/search-events.mjs";
import { observeVisit, searchReferral } from "../release/search-visit.mjs";
import { pairLink } from "../release/reviewed-pairs.mjs";
import { files } from "../release/study-model.mjs";
import { studyBuild } from "../scripts/build-study.mjs";
const root = "https://kuwaitibooks.com";
const target = root + "/api/v1/search-visit";
const origin = {
  Origin: root,
  "Sec-Fetch-Site": "same-origin",
  "Content-Type": "text/plain",
};
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("deploy/activity-schema.sql", "utf8"));
const env = {
  ENVIRONMENT: "production",
  ACTIVITY_ENABLED: "true",
  REPORT_LIMIT: { limit: async () => ({ success: true }) },
  ACTIVITY_DB: {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            run() {
              return db.prepare(sql).run(...args);
            },
          };
        },
      };
    },
  },
};
const req = (body, headers = {}, url = target) =>
  new Request(url, {
    method: "POST",
    headers: { ...origin, "Content-Length": String(body.length), ...headers },
    body,
  });
test("transport rejects cross-origin, untrusted payloads, disabled metrics and unbounded input", async () => {
  const entry = "entry";
  for (const [r, code] of [
    [req(entry, { Origin: "https://example.org" }), 403],
    [req(entry, { "Sec-Fetch-Site": "cross-site" }), 403],
    [req(entry, { "Content-Length": "200" }), 400],
    [req(entry, { DNT: "1" }), 403],
    [req("hello"), 400],
    [req("read:2000-01-01"), 400],
    [req(entry, {}, target + "?q=user"), 403],
    [new Request(target), 405],
  ])
    assert.equal((await searchEvent(r, env)).status, code);
  assert.equal(
    (await searchEvent(req(entry), { ...env, ACTIVITY_ENABLED: "false" }))
      .status,
    503,
  );
  assert.equal(
    (
      await searchEvent(req(entry), {
        ...env,
        REPORT_LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM usage_daily").get().n, 0);
});
test("anonymous daily conversion is attributed to the entry day, and never exceeds eligible arrivals", async () => {
  const arrival = Date.parse("2026-12-30T20:58:00Z");
  const convert = () =>
    searchEvent(req("read:2026-12-30"), env, arrival + 360000);
  await convert();
  assert.equal(db.prepare("SELECT count(*) n FROM usage_daily").get().n, 0);
  assert.equal(
    await (await searchEvent(req("entry"), env, arrival)).text(),
    "2026-12-30",
  );
  await convert();
  await convert();
  assert.deepEqual(
    db
      .prepare("SELECT day,asset,event,total FROM usage_daily ORDER BY event")
      .all()
      .map(Object.values),
    [
      ["2026-12-30", "", "search_entry", 1],
      ["2026-12-30", "", "search_visible_read", 1],
    ],
  );
  const report = readFileSync("scripts/search-reading.sql", "utf8").replace(
    "'now'",
    "'2026-12-31T08:00:00Z'",
  );
  const rows = db.prepare(report).all();
  assert.equal(rows[0].percent_started, 100);
  assert.equal(rows[1].percent_started, null);
});
test("entry and visible frame count once across reloads without search phrases or IDs", async () => {
  const queue = [],
    tab = new Map(),
    frame = new Event("kb:page-visible");
  const win = Object.assign(new EventTarget(), {
    location: new URL(root + "/grades/12"),
    navigator: {},
    document: Object.assign(new EventTarget(), {
      referrer: "https://www.google.com.kw/search?q=private",
      visibilityState: "visible",
    }),
    sessionStorage: {
      setItem: (k, v) => tab.set(k, v),
      getItem: (k) => tab.get(k),
      removeItem: (k) => tab.delete(k),
    },
    performance: { getEntriesByType: () => [{ type: "navigate" }] },
    fetch: async (url, o) => {
      queue.push([url, o.body, o.credentials]);
      return new Response("2026-12-30");
    },
  });
  win.top = win;
  assert.equal(searchReferral("https://google.com.evil.example/"), false);
  observeVisit(win);
  await new Promise(setImmediate);
  assert.equal(queue.length, 1);
  win.document.referrer = "";
  win.location = new URL(root + "/study/memo/12/science/biology/solved/");
  observeVisit(win);
  win.dispatchEvent(frame);
  win.dispatchEvent(frame);
  observeVisit(win);
  win.dispatchEvent(frame);
  assert.deepEqual(queue, [
    ["/api/v1/search-visit", "entry", "omit"],
    ["/api/v1/search-visit", "read:2026-12-30", "omit"],
  ]);
  assert.ok(!JSON.stringify([...tab]).includes("private"));
});
test("review requires one approved reciprocal, active, version-matched pair", async () => {
  const solved = "question-bank/12/science/biology/solved/",
    training = "question-bank/12/science/biology/unsolved/";
  const a = files.get(solved.slice(0, -1)),
    b = files.get(training.slice(0, -1));
  const data = new Map(
    [a, b].map((v) => [v.slug, { size: 10, etag: "a".repeat(32) }]),
  );
  const revision = createHash("sha256")
    .update(JSON.stringify([a, b].map((v) => [v.slug, 10, "a".repeat(32)])))
    .digest("hex");
  const record = {
    reviewed: true,
    orderMatched: true,
    term: "s1",
    date: "2026-12-30",
    edition: "test",
    solved: a.slug,
    training: b.slug,
    revision,
  };
  const link = (v, rows) => pairLink(v, {}, rows, async () => data);
  assert.equal(await pairLink(a, {}), "");
  assert.ok(
    (await link(a, [record])).includes('href="/study/' + training + '"'),
  );
  assert.ok((await link(b, [record])).includes('href="/study/' + solved + '"'));
  for (const bad of [
    { orderMatched: false },
    { reviewed: false },
    { term: "s2" },
    { training: "question-bank/11/science/biology/unsolved" },
    { revision: "" },
    { edition: "" },
  ])
    assert.equal(await link(a, [{ ...record, ...bad }]), "");
  assert.equal(await link(b, [record, record]), "");
  data.get(a.slug).size++;
  assert.equal(await link(b, [record]), "");
  data.delete(a.slug);
  assert.equal(await link(b, [record]), "");
});
test("unavailable subject stays out of search and cannot offer downloads", async () => {
  const site = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const res = await site.fetch(
    new Request(root + "/grades/12/science/biology"),
    { ENVIRONMENT: "production", SEO_PUBLIC: "true" },
  );
  assert.match(res.headers.get("X-Robots-Tag"), /noindex/);
  const x = await res.text();
  assert.doesNotMatch(x, /href="\/pdf\//);
  assert.match(x, /لم ترفع/);
  assert.equal((await site.fetch(req("entry"), {})).status, 503);
});
