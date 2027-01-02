import { chromium } from "playwright";
import assert from "node:assert/strict";
import { directory } from "../student-lab/web/literary.mjs";
import dir from "../student-lab/web/directory.json" with { type: "json" };
import { studyBuild } from "./build-study.mjs";
const site = (
  await import(
    "data:text/javascript;base64," +
      Buffer.from(await studyBuild()).toString("base64")
  )
).default;
const root = "https://kuwaitibooks.com";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await browser.newPage();
  // Opted-out generation must never contact analytics. Opted-in events are
  // tested separately against a local collector.
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true }),
  );
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", async (r) => {
    const url = r.request().url();
    if (!url.startsWith(root + "/")) {
      errors.push("unexpected third-party request");
      return r.abort();
    }
    if (url !== root + "/api/v1/lab/settings") requests.push(url);
    const resp = await site.fetch(new Request(url));
    await r.fulfill({
      status: resp.status,
      headers: Object.fromEntries(resp.headers),
      body: Buffer.from(await resp.arrayBuffer()),
    });
  });
  await p.goto(root + "/student-lab/");
  await p.waitForSelector("#preview");
  await p.evaluate(() => document.fonts.ready);
  const before = requests.length;
  let total = 0,
    blocked = 0,
    axis = 0,
    failed = [];
  for (const item of directory(dir)) {
    const result = await p.evaluate(async ({ grade, id, topics }) => {
      const get = (k) => document.getElementById(k);
      function set(k, v, evt = "change") {
        get(k).value = String(v);
        get(k).dispatchEvent(new Event(evt));
      }
      set("grade", grade);
      set("subject", id);
      let done = 0,
        held = 0,
        axes = 0;
      const problems = [];
      for (const [name, , points] of topics) {
        set("lesson", name);
        if (
          get("lesson").value !== name ||
          get("topic").value !== name ||
          get("axis").options.length !== points.length + 1
        ) {
          problems.push([name, "selector"]);
          continue;
        }
        axes += points.length;
        for (const kind of ["report", "project", "research"]) {
          set("kind", kind, "input");
          set("pages", "1", "input");
          get("create").click();
          if (points.every(([, flag]) => flag)) {
            if (
              !get("create").disabled ||
              !get("pdf").disabled ||
              !get("word").disabled ||
              !get("coverage").textContent.includes("معلّق")
            )
              problems.push([name, kind, "suspended material enabled"]);
            else held++;
            continue;
          }
          const text = get("edit").value;
          if (
            get("word").disabled ||
            get("pdf").disabled ||
            !text.trim() ||
            !text.includes(name) ||
            !text.includes(
              ["english", "french"].includes(id)
                ? "Kuwaiti Books"
                : "كويتي بوكس",
            ) ||
            /\[(أضف |اكتب |اشرح |لخّص |أدرج |Explain |Write |Add |Summarize |List )/.test(
              text,
            ) ||
            get("edit").dir !==
              (["english", "french"].includes(id) ? "ltr" : "rtl") ||
            !text.includes(
              id === "french"
                ? "Références"
                : id === "english"
                  ? "References"
                  : "المراجع",
            )
          )
            problems.push([
              name,
              kind,
              get("lab-status").textContent.slice(0, 45),
            ]);
          else done++;
        }
      }
      return { done, axes, problems, held };
    }, item);
    total += result.done;
    blocked += result.held;
    axis += result.axes;
    failed.push(...result.problems.map((x) => [item.grade, item.id, ...x]));
  }
  console.log({
    total,
    axis,
    blocked,
    failures: failed.length,
    examples: failed.slice(0, 6),
  });
  assert.deepEqual(errors, []);
  assert.equal(before, requests.length);
  assert.equal(axis, 3739);
  assert.equal(total + blocked, 1752);
  assert.equal(total, 1740);
  assert.equal(blocked, 12);
  assert.equal(failed.length, 0);
} finally {
  await browser.close();
}
