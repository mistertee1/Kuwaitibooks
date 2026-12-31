import { restoreSamples, digest } from "./stage-fixture.mjs";
import samples from "../worker/samples.json" with { type: "json" };
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { test, expect } from "@playwright/test";
import { local, id } from "./local.mjs";
import axe from "axe-core";
import { mkdirSync } from "node:fs";
let x;
test.beforeAll(async () => {
  x = await local({ assets: true, port: 8796 });
  await x.publish();
});
test.afterAll(async () => {
  await x?.mf.dispose();
});
const errors = [];
test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log(m.text().slice(0, 190));
  });
});
test.afterEach(() => expect(errors).toEqual([]));
async function check(page, name) {
  await page.evaluate(() => document.fonts.ready);
  if (name === "reader") await page.waitForTimeout(320);
  await page.evaluate(axe.source);
  const faults = await page.evaluate(async () => {
    const axe = window.axe;
    const out = await axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
    });
    return out.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 3).map((n) => n.target),
    ]);
  });
  await expect(page.locator("#module-retry")).toHaveCount(0);
  expect.soft(faults, name).toEqual([]);
}
async function snap(page, name, width) {
  await page.setViewportSize({ width, height: width > 700 ? 920 : 844 });
  await page.evaluate(() => document.fonts.ready);
  if (name === "reader") await page.waitForTimeout(320);
  await expect(page.locator("body")).toBeVisible();
  expect
    .soft(await page.evaluate(() => document.documentElement.scrollWidth), name)
    .toBeLessThanOrEqual(width);
  if (process.env.CAPTURE && [390, 1440].includes(width)) {
    mkdirSync("test-results/views", { recursive: true });
    await page.screenshot({
      path: "test-results/views/" + name + "-" + width + ".png",
      fullPage: true,
    });
  }
}
test("student flow and layout", async ({ page }) => {
  const home = await page.goto("/");
  expect(home.status()).toBe(200);
  expect(home.headers()["content-security-policy"]).toContain(
    "object-src 'none'",
  );
  await expect(page.locator("#shelf a")).toHaveCount(1);
  await check(page, "home");
  for (const w of [320, 360, 390, 768, 1024, 1440]) await snap(page, "home", w);
  await page.locator("#theme").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await check(page, "night");
  await snap(page, "night", 390);
  await page.locator("#theme").click();
  await page.getByLabel("الصف 12", { exact: true }).click();
  await expect(page.locator("#results a")).toHaveCount(1);
  await page.locator("[name=semester]").selectOption("2");
  await expect(page.locator("#message")).toContainText("الثاني");
  await page.locator("[name=semester]").selectOption("1");
  await page.locator("[name=track]").selectOption("science");
  await page.locator("#query").fill("فِيزْياء");
  await expect(page).toHaveURL(/q=/);
  await expect(page.locator("#results a")).toHaveCount(1);
  await check(page, "library");
  for (const w of [320, 360, 390, 768, 1024, 1440])
    await snap(page, "library", w);
  await page.locator("#results a").click();
  await expect(page.locator("#book h1")).toContainText("الفيزياء");
  await check(page, "book");
  for (const w of [320, 360, 390, 768, 1024, 1440]) await snap(page, "book", w);
  await page.locator("#save").click();
  await page.locator("#report summary").click();
  await page.locator("#report input").fill("2");
  await page.locator("#report button").click();
  await expect(page.locator("#report p")).toContainText("وصل");
  await page.locator("#report summary").click();
  await page.locator("#open").click();
  await expect(page.locator("#reader-status")).toContainText("من 3", {
    timeout: 12000,
  });
  await page.locator("#after").click();
  await expect(page.locator("#reader-status")).toContainText("صفحة 2");
  await page.locator("#plus").click();
  await page.locator("#thumbs").click();
  await expect(page.locator("#strip button")).toHaveCount(3);
  await page.locator("#strip button").first().click();
  await page.locator("#find input").fill("Physics");
  await page
    .locator("#find")
    .getByRole("button", { name: "بحث في النص" })
    .click();
  await expect(page.locator("#reader-status")).toContainText("صفحة 2");
  await page.locator("#minus").click();
  await check(page, "reader");
  for (const w of [320, 360, 390, 768, 1024, 1440])
    await snap(page, "reader", w);
  await page.locator("#close").click();
  await page.reload();
  await page.locator("#open").click();
  await expect(page.locator("#reader-status")).toContainText("صفحة 2");
  await page.locator("#close").click();
  const download = page.waitForEvent("download", { timeout: 8000 });
  await page.locator("#book [data-file]").click();
  expect((await download).suggestedFilename()).toContain(id);
  await page.locator("#back").click();
  await expect(page).toHaveURL(/track=science/);
  await expect(page.locator("[name=grade]")).toHaveValue("12");
  await page.locator(".saved").click();
  await expect(page.locator("#results a")).toHaveCount(1);
  await page.goto("/#/secondary/12/sci/sem1");
  await expect(page.locator("[name=track]")).toHaveValue("science");
  await page.goto("/#/book/" + id);
  await expect(page.locator("#book h1")).toContainText("الفيزياء");
  await page.goto("/library/?q=%3Csvg%3E");
  await expect(page.locator("#message")).toContainText("ما لقينا");
  expect((await page.goto("/missing/")).status()).toBe(404);
});
test("analyst view and blocked routes", async ({ page }) => {
  expect((await page.request.get("/console/")).status()).toBe(404);
  expect((await page.request.get("/admin/")).status()).toBe(403);
  await page.setExtraHTTPHeaders({
    "Cf-Access-Jwt-Assertion": await x.token("analyst"),
  });
  await page.goto("/admin/");
  await expect(page.locator("#role")).toContainText("محلل");
  await expect(page.locator("#sync")).toBeHidden();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await page.locator("button.primary").click();
  const cards = page.locator("#stats > div");
  await expect(cards).toHaveCount(5);
  await expect(cards).toContainText([
    "فتح كتاب أو مذكرة",
    "استجابات بدء المعاينة",
    "طلبات التنزيل",
    "استجابات التنزيل",
    "بدء القراءة من البحث",
  ]);
  await expect(cards.last().locator("strong")).toBeVisible();
  await check(page, "admin");
  for (const w of [320, 360, 390, 768, 1024, 1440])
    await snap(page, "admin", w);
});
test("keyboard, legacy routes and links at double text scale", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await snap(page, "zoom", 768);
  for (const href of await page
    .locator("header a,footer a,.stages a,.help a")
    .evaluateAll((links) => links.map((a) => a.href))) {
    expect((await page.request.get(href)).status()).toBe(200);
  }
  const result = await page.request.get(
    "/grade-12/science/semester-1/physics/",
  );
  expect(result.url()).toContain("/books/" + id + "/");
  expect((await page.request.get("/books/unknown/")).status()).toBe(404);
  await page.goto(
    "/library/?q=" +
      encodeURIComponent("حل كتاب الفيزياء الصف الثاني عشر الفصل الأول"),
  );
  await expect(page.locator("#results a")).toHaveCount(1);
});

test("staging reader handles Arabic, a network error, slow analytics and a withdrawal", async ({
  page,
}) => {
  const stage = await local({
    port: 8797,
    staging: true,
    seed: false,
    assets: true,
  });
  try {
    execFileSync(process.execPath, ["scripts/staging-samples.mjs"]);
    await restoreSamples(stage);
    await page.setViewportSize({ width: 360, height: 800 });
    const sample = samples.find((x) => x.subject === "physics");
    const url = stage.origin + "/books/" + sample.id + "/";
    await page.goto(stage.origin + "/library/?grade=12&track=science");
    await expect(page.locator("#results a")).toHaveCount(1);
    await page.locator("[name=grade]").selectOption("9");
    await expect(page.locator("#track")).toBeHidden();
    await expect(page).not.toHaveURL(/track=/);
    await page.locator("[name=grade]").selectOption("12");
    await expect(page.locator("[name=track]")).toHaveValue("");
    await expect(page.locator("#results a")).toHaveCount(2);
    await page.goBack();
    await expect(page.locator("[name=grade]")).toHaveValue("9");
    await expect(page.locator("#results a")).toHaveCount(1);
    await page.locator("#query").fill("science");
    await page.locator("#query").press("Enter");
    await expect(page.locator("#results a")).toContainText("العلوم");
    await page.goto(url);
    await expect(page.locator(".staging-note")).toContainText("للتجربة");
    await expect(page.locator("[data-value=level]")).toContainText(
      "غير معتمدة",
    );
    await page.route(
      "**/preview?*",
      (route) => route.fulfill({ status: 503, body: "unavailable" }),
      { times: 1 },
    );
    await page.locator("#open").click();
    await expect(page.locator("#retry")).toBeVisible({ timeout: 12000 });
    await page.locator("#retry").click();
    await expect(page.locator("#reader-status")).toContainText("صفحة 1", {
      timeout: 12000,
    });
    await page.locator("#transcript summary").click();
    await expect(page.locator("#transcript div")).toContainText(sample.topic);
    await page.evaluate(() => {
      const thumbs = document.getElementById("thumbs");
      thumbs.click();
      thumbs.click();
      thumbs.click();
    });
    await expect(page.locator("#strip button")).toHaveCount(3);
    await page.locator("#thumbs").click();
    await expect(page.locator("#strip button")).toHaveCount(0);
    await page.evaluate(() => {
      const form = document.getElementById("find"),
        input = form.querySelector("input");
      input.value = "عبارة غير موجودة";
      form.requestSubmit();
      input.value = "";
      form.requestSubmit();
    });
    await expect(page.locator("#reader-status")).toContainText("صفحة 1");
    await page.locator("#find input").fill("عَدّاء");
    await page.locator("#find input").press("Enter");
    await expect(page.locator("#reader-status")).toContainText("صفحة 2");
    await expect(page.locator("#transcript div")).toContainText(
      sample.question,
    );
    await snap(page, "staging-text", 390);
    await check(page, "staging-text");
    await page.locator("#close").click();
    await expect(page.locator("#open")).toBeFocused();
    await page.locator("#open").click();
    await expect(page.locator("#reader-status")).toContainText("صفحة 2");
    await page.locator("#close").click();
    // A permanently stalled analytics endpoint must never stop a download.
    await page.route("**/api/v1/intents", () => {});
    const download = page.waitForEvent("download", { timeout: 7500 });
    await page.locator("#book [data-file]").click();
    const file = await download;
    expect(digest(readFileSync(await file.path()))).toBe(sample.sha256);
    await stage.db
      .prepare("UPDATE versions SET state='withdrawn' WHERE id=?")
      .bind(sample.version)
      .run();
    const gone = await page.reload();
    expect(gone.status()).toBe(404);
    await expect(page.locator("#book")).toHaveCount(0);
    expect(
      (
        await page.request.get(
          stage.origin +
            "/api/v1/books/" +
            sample.id +
            "/preview?v=" +
            sample.version,
        )
      ).status(),
    ).toBe(404);
  } finally {
    await stage.mf.dispose();
  }
});

test.describe("touch layout", () => {
  test.use({
    hasTouch: true,
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
  });
  test("3D artwork, reduced motion and reading with storage turned off", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Disabled", "SecurityError");
        },
      });
      Object.defineProperty(window, "sessionStorage", {
        get() {
          throw new DOMException("Disabled", "SecurityError");
        },
      });
    });
    await page.goto("/");
    const art = page.locator(".coast img,.stage-art");
    await expect(art).toHaveCount(4);
    await art.evaluateAll(async (imgs) =>
      Promise.all(imgs.map((x) => x.decode())),
    );
    await expect(page.locator(".coast img")).toBeVisible();
    expect(
      await art.evaluateAll((images) =>
        images.every(
          (img) =>
            img.alt === "" &&
            img.naturalWidth > 0 &&
            img.currentSrc.startsWith(location.origin + "/art/"),
        ),
      ),
    ).toBeTruthy();
    await expect(page.locator(".stage.primary > a")).toHaveAccessibleName(
      "الابتدائي",
    );
    await expect(page.locator(".stage > div a").first()).toHaveCSS(
      "transition-duration",
      "0s",
    );
    await page.locator("#theme").tap();
    await expect(page.locator("#theme")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByLabel("الصف 12", { exact: true }).tap();
    await page.locator("#results a").first().tap();
    await page.locator("#save").tap();
    await expect(page.locator("#note")).toContainText("تعذّر الحفظ");
    await page.locator("#open").tap();
    await expect(page.locator("#reader-status")).toContainText("صفحة 1", {
      timeout: 12000,
    });
    await page.locator("#after").tap();
    await expect(page.locator("#reader-status")).toContainText("صفحة 2");
    await page.locator("#close").tap();
    await expect(page.locator("#reader")).toBeHidden();
    await page.goto("/");
    await expect(page.locator("#shelf a")).toHaveCount(1);
    await expect(page.locator("#resume")).toBeHidden();
  });
});
test("anonymous navigation from stages to tracks, subject and reader", async ({
  page,
}) => {
  await page.goto("/grades/");
  await expect(page.locator("#sections a")).toHaveCount(3);
  await check(page, "grade picker");
  await page
    .locator("#sections a")
    .filter({ hasText: "المرحلة الثانوية" })
    .click();
  await page
    .locator("#sections a")
    .filter({ hasText: "الصف الثاني عشر" })
    .click();
  await expect(page.locator("#sections a")).toHaveCount(2);
  await page
    .locator("#sections a")
    .filter({ hasText: "المسار العلمي" })
    .click();
  await expect(page.locator("#trail a")).toHaveCount(4);
  await page.locator("#sections a").filter({ hasText: "الفيزياء" }).click();
  await expect(page.locator("#open")).toBeEnabled();
  await page.goBack();
  await page.locator("#trail a").first().click();
  await page.locator("#query").fill("فيزياء");
  await expect(page.locator("#sections a")).toHaveCount(1);
});

test("legal policies are reachable without an account", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  const routes = [
    ["/privacy/", "سياسة الخصوصية"],
    ["/terms/", "شروط الاستخدام"],
    ["/cookies/", "سياسة التخزين والإعلانات"],
    ["/rights/", "حقوق النشر والإبلاغ"],
    ["/contact/", "تواصل معنا"],
    ["/about/", "عن كويتي بوكس"],
    ["/method/", "طريقة مراجعة الكتب"],
  ];
  await page.goto("/");
  const origin = new URL(page.url()).origin;
  const external = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== origin) external.push(request.url());
  });
  for (const [path, title] of routes) {
    const link = page.locator('footer a[href="' + path + '"]');
    await link.click();
    await expect(page.locator("main h1")).toHaveText(title);
    const date = page.locator("main time");
    await expect(date).toHaveAttribute("datetime", "2026-12-29");
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.locator("main h2").first()).toBeVisible();
    const width = await page.evaluate(() => document.body.scrollWidth);
    expect(width).toBeLessThanOrEqual(320);
    const html = page.locator("html");
    const rootWidth = await html.evaluate((el) => el.scrollWidth);
    expect(rootWidth).toBeLessThanOrEqual(320);
  }
  await page.goto("/cookies/");
  await expect(page.locator("main")).toContainText("الإعلانات معطلة حاليًا");
  await page.locator("#theme").click();
  await check(page, "legal-dark");
  expect(external).toEqual([]);
});

test("review gallery labels exceptions and restores filters after a book", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const activate = () => {
      if (!document.documentElement) return;
      document.documentElement.dataset.trial = "1";
      observer.disconnect();
    };
    const observer = new MutationObserver(activate);
    observer.observe(document, { childList: true });
    activate();
  });
  await page.route("**/api/v1/books?scope=trial&page=1", (route) =>
    route.fulfill({
      json: {
        more: false,
        items: [
          {
            id,
            version: 1,
            title: "الأحياء",
            kind: "trial",
            grade: 12,
            track: "science",
            review: "hold",
          },
          {
            id: "fixture-manual",
            version: 2,
            title: "الفيزياء",
            kind: "trial",
            grade: 12,
            track: "science",
            review: "manual",
          },
          {
            id: "fixture-regular",
            version: 3,
            title: "الرياضيات",
            kind: "trial",
            grade: 9,
            track: "common",
            review: "trial",
          },
        ],
      },
    }),
  );
  await page.route("**/api/v1/books/*/cover?*", (route) =>
    route.fulfill({ path: "public/brand/mark.png", contentType: "image/png" }),
  );
  await page.goto("/covers/");
  const buttons = page.locator("#gallery button");
  await expect(buttons).toHaveCount(3);
  await page.locator("#review-filter").selectOption("manual");
  await expect(buttons).toHaveCount(1);
  await expect(buttons).toContainText("تحتاج تدقيقًا يدويًا");
  await page.locator("#review-filter").selectOption("hold");
  await page.locator("#grade-filter").selectOption("12");
  await page.locator("#subject-filter").fill("احياء");
  await expect(buttons).toHaveCount(1);
  await expect(buttons).toContainText("موقوفة عن النشر");
  await buttons.click();
  await expect(page.locator("#cover-notice")).toContainText("تداخل");
  await page.locator("#open-book").click();
  await expect(page.locator("#back")).toHaveText("العودة للأغلفة");
  await page.locator("#back").click();
  await expect(page.locator("#review-filter")).toHaveValue("hold");
  await expect(page.locator("#grade-filter")).toHaveValue("12");
  await expect(page.locator("#subject-filter")).toHaveValue("احياء");
  await expect(buttons).toHaveCount(1);
  await check(page, "review gallery");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("study sections respect actual inventory, tracks, versions and return path", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".study-links a")).toHaveCount(9);
  await page.locator('[data-section="model-exam"]').click();
  const cards = page.locator(".study-group");
  const section = (name) => page.locator('[data-section="' + name + '"]');
  await expect(cards).toHaveCount(15);
  await expect(page.locator("#study-count")).toContainText("٦٠");
  await page.locator("#study-track").selectOption("science");
  await expect(page.locator("#study-list")).toContainText("اللغة العربية");
  await expect(page.locator("#study-list")).not.toContainText("اللغة الفرنسية");
  await page.locator("#study-subject").selectOption("physics");
  await expect(section("language-functions")).toBeHidden();
  await expect(cards).toHaveCount(1);
  await page.locator("#study-version").selectOption("unsolved");
  await expect(page.locator(".study-row")).toHaveCount(2);
  await expect(page.locator("#study-count")).toContainText("٢");
  await expect(page.locator(".study-files a")).toHaveCount(0);
  await check(page, "study results");
  await cards.locator("a").click();
  await expect(page.locator("#open")).toBeEnabled();
  await expect(page.locator("#back")).toHaveText("العودة لأقسام المذاكرة");
  await page.locator("#back").click();
  await expect(page.locator("#study-subject")).toHaveValue("physics");
  await expect(page.locator("#study-version")).toHaveValue("unsolved");
  await expect(section("model-exam")).toHaveAttribute("aria-current", "true");
  await page.locator("#study-subject").selectOption("english");
  await section("language-functions").click();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("اللغة الإنجليزية");
  await expect(page.locator("#study-grade option")).toHaveCount(2);
  await page.locator("#study-grade").selectOption("11");
  await expect(page.locator("#study-track")).toBeVisible();
  await expect(cards).toHaveCount(1);
  await page.locator("#study-term").selectOption("2");
  await expect(cards).toHaveCount(0);
  await expect(page.locator("#study-info")).toContainText("الفصل الثاني");
  await page.locator("#study-info button").click();
  await expect(cards).toHaveCount(1);
  await page.locator("#theme").click();
  await check(page, "study night");
  for (const width of [320, 390, 768, 1440]) await snap(page, "study", width);
  await page.goto("/study/?grade=10");
  await expect(page.locator("#study-grade")).toHaveValue("12");
  await page.goto("/grades/?grade=12&track=literary");
  await page.locator("#grade-study").click();
  await expect(page.locator("#study-track")).toHaveValue("literary");
  await expect(page.locator("#study-list")).not.toContainText("الفيزياء");
  await page.locator("#study-subject").selectOption("constitution");
  await section("past-exams").click();
  await expect(page.locator("#study-count")).toHaveText("");
  await expect(cards).toHaveCount(0);
  await page.locator("#study-info button").click();
  await expect(cards).toHaveCount(1);
});

test("senior study finder filters locally, counts matches and keeps a return path", async ({
  page,
}) => {
  await page.goto("/grades/?grade=12");
  await expect(page.locator("#directory-heading")).toHaveText("اختر المسار");
  await page.locator("#grade-study").click();
  const q = page.locator("#study-query"),
    rows = page.locator(".study-row:visible");
  await page.locator("#study-list a").first().waitFor();
  const requests = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/v1/books?")) requests.push(r.url());
  });
  const phrase = "بنك اسئلة الفِيزياء";
  await q.fill(phrase);
  await expect(rows).toHaveCount(1);
  await expect(page.locator("#study-count")).toContainText("٢");
  await expect(rows).toContainText("بنوك الأسئلة");
  await q.press("Enter");
  await expect(page.locator("#study-title")).toBeFocused();
  expect(requests).toHaveLength(0);
  expect(new URL(page.url()).searchParams.has("q")).toBeFalsy();
  await page.locator("#study-list article:visible a").click();
  await page.locator("#back").click();
  await expect(q).toHaveValue(phrase);
  await expect(rows).toHaveCount(1);
  await q.fill("فيزياء النموذج الثاني");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("النموذج الثاني");
  await q.fill("لا نتيجة مطابقة");
  await expect(page.locator("#study-list article:visible")).toHaveCount(0);
  await page.locator("#study-info button").click();
  await expect(q).toHaveValue("");
  await page.locator("#study-grade").selectOption("11");
  await q.fill("جيولوجيا");
  await expect(page.locator(".study-head:visible h3")).toContainText(
    "علم الأرض",
  );
  await page.locator("#study-track").selectOption("literary");
  await expect(page.locator(".study-group:visible")).toHaveCount(0);
  await page.locator("#study-reset").click();
  await expect(page.locator("#study-grade")).toHaveValue("11");
  await expect(page.locator("#study-count")).toContainText("٢٥٣");
  await q.fill("وظائف انجليزي");
  await expect(rows).toHaveCount(1);
  await check(page, "local study search");
  for (const width of [320, 390, 768, 1366]) await snap(page, "finder", width);
  await page.goto("/grades/");
  await page.locator("#query").fill("فيزياء");
  await page
    .locator("#sections a")
    .filter({ hasText: "الفيزياء" })
    .first()
    .click();
  await page.locator("#back").click();
  await expect(page.locator("#query")).toHaveValue("فيزياء");
  await expect(page.locator("#sections a")).toHaveCount(1);
});

test("typing before the page module loads survives search initialization", async ({
  page,
}) => {
  for (const [path, field, result] of [
    ["grades", "#query", "#sections a"],
    ["study", "#study-query", ".study-group:visible"],
  ]) {
    let resume;
    const ready = new Promise((resolve) => {
      resume = resolve;
    });
    const pattern = "**/_astro/" + path + ".*.js";
    await page.route(pattern, async (route) => {
      await ready;
      await route.continue();
    });
    try {
      await page.goto("/" + path + "/", { waitUntil: "commit" });
      await page.locator(field).fill("فيزياء");
    } finally {
      resume();
    }
    await page.waitForLoadState("domcontentloaded");
    await expect(page.locator(field)).toHaveValue("فيزياء");
    await expect(page.locator(result)).toHaveCount(1);
    await expect(page.locator(result)).toContainText("الفيزياء");
    await expect(page).toHaveURL(/#q=/);
    await page.unroute(pattern);
  }
});

test("reader accepts Arabic page numbers, keyboard and version-specific resume", async ({
  page,
}) => {
  await page.goto("/books/" + id + "/");
  await expect(page.locator("#book-study")).toBeVisible();
  await page.locator("#open").click();
  const field = page.locator("#page"),
    status = page.locator("#reader-status");
  await expect(status).toContainText("صفحة 1", { timeout: 12000 });
  await page.locator("#find input").fill("Physics");
  const couldCancel = await page.evaluate(() => {
    document.querySelector("#find").requestSubmit();
    const cancel = document.getElementById("stop-search");
    const visible = !cancel.hidden;
    cancel.click();
    return visible;
  });
  expect(couldCancel).toBeTruthy();
  await expect(page.locator("#stop-search")).toBeHidden();
  await expect(page.locator("#find input")).toBeFocused();
  await expect(status).toContainText("صفحة 1");
  await field.fill("٤");
  await field.press("Enter");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(status).toContainText("من ١ إلى ٣");
  await expect(page.locator("#reading-progress")).toHaveJSProperty("value", 1);
  await field.fill("٢");
  await page.locator("#go").click();
  await expect(status).toContainText("صفحة 2");
  await expect(page.locator("#reading-progress")).toHaveJSProperty("value", 2);
  await expect(page.locator(".paper")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(status).toContainText("صفحة 3");
  await expect(page.locator("#after")).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(status).toContainText("صفحة 2");
  await field.fill("۱");
  await field.press("Enter");
  await expect(status).toContainText("صفحة 1");
  await field.fill("2");
  await field.press("Enter");
  await expect(status).toContainText("صفحة 2");
  await page.keyboard.press("Escape");
  await expect(page.locator("#open")).toBeFocused();
  await expect(page.locator("#open")).toContainText("صفحة ٢");
  await page.goto("/");
  const card = page.locator("#resume");
  await expect(card).toBeVisible();
  await expect(card).toContainText("الفيزياء");
  await expect(card).toContainText("الصف ١٢ · الصفحة ٢ من ٣");
  await check(page, "resume");
  for (const width of [320, 390, 768, 1440]) await snap(page, "resume", width);
  await page.locator("#theme").click();
  await check(page, "resume night");
  await page.locator("#resume-link").click();
  await expect(status).toContainText("صفحة 2", { timeout: 12000 });
  await page.locator("#close").click();
  await page.locator("#back").click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator("#resume-hide").click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.locator("#shelf a")).toHaveCount(1);
  await expect(card).toBeHidden();
  await page.goto("/books/" + id + "/");
  await expect(page.locator("#open")).toContainText("صفحة ٢");
});
test("last book is revalidated and no unavailable edition is offered", async ({
  page,
}) => {
  await page.goto("/books/" + id + "/");
  const version = Number(
    await page.locator("#book").getAttribute("data-version"),
  );
  await page.evaluate(
    ({ id, version }) => {
      const key = id + ":" + version;
      localStorage.setItem("kb:recent", key);
      localStorage.setItem("kb:" + key, "2");
    },
    { id, version },
  );
  const pattern = "**/api/v1/books/" + id + "?v=*";
  await page.route(
    pattern,
    (route) => route.fulfill({ status: 404, body: "gone" }),
    { times: 1 },
  );
  const gone = page.waitForResponse((r) =>
    r.url().includes("/books/" + id + "?v="),
  );
  await page.goto("/");
  expect((await gone).status()).toBe(404);
  await expect(page.locator("#shelf a")).toHaveCount(1);
  await expect(page.locator("#resume")).toBeHidden();
  await page.route(pattern, (route) =>
    route.fulfill({
      json: {
        id,
        version,
        grade: 11,
        title: "كتاب للمراجعة",
        pages: 3,
        review: "hold",
      },
    }),
  );
  await page.reload();
  await expect(page.locator("#resume-warning")).toContainText("موقوفة");
  await expect(page.locator("#resume-link")).not.toHaveAttribute(
    "href",
    /#resume/,
  );
  await page.locator("#resume-link").click();
  await expect(page.locator("#open")).toBeEnabled();
  await expect(page.locator("#reader")).toBeHidden();
});
test("failed module gives an explicit retry without automatic reloads", async ({
  page,
}) => {
  // Keep the module unavailable for the whole navigation. A prefetch or
  // a second request by the browser must not silently end the outage.
  const outage = /\/_astro\/study\.[^/]+\.js(?:\?.*)?$/;
  let failures = 0;
  let navigations = 0;
  page.on("request", (request) => {
    if (request.isNavigationRequest()) navigations++;
  });
  await page.route(outage, async (route) => {
    failures++;
    await route.fulfill({
      status: 404,
      contentType: "text/plain",
      body: "missing",
    });
  });
  await page.goto("/study/?grade=11&subject=english");
  expect(failures).toBeGreaterThan(0);
  await expect(page.locator("#study-list article")).toHaveCount(0);
  await expect(page.locator("#module-retry")).toContainText("تعذّر");
  expect(navigations).toBe(1);
  await page.unroute(outage);
  await expect(page.locator("#module-retry button")).toBeVisible();
  await page.locator("#module-retry button").click();
  await expect(page.locator("#study-list article")).toHaveCount(1);
  await expect(page.locator("#study-grade")).toHaveValue("11");
  await expect(page.locator("#module-retry")).toHaveCount(0);
});

test("a second tab follows verified reading progress even with delayed metadata", async ({
  page,
  context,
}) => {
  const home = await context.newPage();
  let release;
  const waitForMetadata = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/books/" + id, async (route) => {
    await waitForMetadata;
    await route.continue();
  });
  try {
    await home.goto("/");
    await expect(home.locator("#shelf a")).toHaveCount(1);
    await page.goto("/books/" + id + "/");
    await page.locator("#open").click();
    await expect(page.locator("#reader-status")).toContainText("صفحة 1", {
      timeout: 12000,
    });
    await page.locator("#after").click();
    await expect(page.locator("#reader-status")).toContainText("صفحة 2");
    await expect(home.locator("#resume")).toBeHidden();
    release();
    const progress = home.locator("#resume-location");
    await expect(progress).toContainText("الصفحة ٢ من ٣");
    await page.locator("#after").click();
    await expect(progress).toContainText("الصفحة ٣ من ٣");
    await home.locator("#resume-hide").click();
    await expect(home.locator("#resume")).toBeHidden();
    await page.locator("#close").click();
    await expect(page.locator("#open")).toContainText("صفحة ٣");
  } finally {
    release();
    await home.close();
  }
});

test("PDF preview scrolls beyond the first page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/books/" + id + "/");
  await page.locator("#open").click();
  const paper = page.locator(".paper");
  const slots = paper.locator(".pdf-page-slot");
  const status = page.locator("#reader-status");
  await expect(status).toContainText("صفحة 1 من 3");
  await expect(slots).toHaveCount(3);
  await expect(slots.first().locator("canvas")).toBeVisible();
  await expect(slots.nth(1).locator("canvas")).toBeVisible();
  // A prefetched canvas should be reused, not rasterized on every visit.
  const reused = slots.nth(1).locator("canvas");
  await reused.evaluate((node) => {
    node.dataset.reuseProbe = "yes";
  });
  await page.locator("#after").click();
  await expect(status).toContainText("صفحة 2 من 3");
  await expect(reused).toHaveAttribute("data-reuse-probe", "yes");
  await paper.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await expect(status).toContainText("صفحة 3 من 3");
  await expect(slots.last().locator("canvas")).toBeVisible();
  await expect(page.locator("#after")).toBeDisabled();
  await page.locator("#prior").click();
  await expect(status).toContainText("صفحة 2 من 3");
  await expect(page.locator("#reading-progress")).toHaveJSProperty("value", 2);
  await page.locator("#close").click();
  await expect(slots).toHaveCount(0);
  await page.locator("#open").click();
  await expect(status).toContainText("صفحة 2 من 3");
});

test("video plan covers all grades and does not advertise unavailable videos", async ({
  page,
}) => {
  await page.goto("/videos/");
  await expect(page.locator(".video-card")).toHaveCount(120);
  await expect(page.locator(".video-grade")).toHaveCount(12);
  await page.locator('a[href="/videos/12/biology/"]').click();
  await expect(page.locator(".video-lessons li")).toHaveCount(15);
  await expect(page.locator(".video-grade h2")).toHaveCount(4);
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.locator(".video-notice").first()).toContainText(
    "٠ فيديو متاح",
  );
  await snap(page, "video-subject", 320);
  await page.goto("/videos/11/geology/");
  await expect(page.locator(".video-lessons li")).toHaveCount(20);
  await expect(page.locator(".video-grade")).toHaveCount(2);
});

test("section motion respects reduced motion and keeps links usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/grades/");
  const cards = page.locator("#sections a");
  await expect(cards).toHaveCount(3);
  const first = cards.first();
  await expect(first).toHaveCSS("animation-name", "kb-enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(first).toHaveCSS("animation-name", "none");
  await expect(first).toHaveCSS("transition-duration", "0s");
  await expect(first).toHaveCSS("translate", "none");
  await cards.filter({ hasText: "المرحلة الثانوية" }).click();
  await expect(page.locator("#sections a")).toHaveCount(3);
  await expect(page.locator("#sections a").first()).toHaveCSS(
    "animation-name",
    "none",
  );
  await snap(page, "reduced-motion-sections", 320);
  await page
    .locator("#sections a")
    .filter({ hasText: "الصف الثاني عشر" })
    .click();
  await expect(page.locator("#sections a")).toHaveCount(2);
});

test("device privacy controls require confirmation and only clear this site's preferences", async ({
  page,
}) => {
  await page.goto("/privacy/");
  await page.evaluate(() => {
    localStorage.setItem("kb:saved", "demo-1");
    localStorage.setItem("kb:recent", "demo-1:3");
    sessionStorage.setItem("kb:return", "fixture");
    localStorage.setItem("unrelated", "retained");
    sessionStorage.setItem("other", "kept");
  });
  const start = page.getByRole("button", { name: "مسح بيانات هذا الجهاز" });
  await start.click();
  await page.getByRole("button", { name: "إلغاء" }).click();
  await expect(start).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem("kb:saved"))).toBe(
    "demo-1",
  );
  await start.click();
  await page.getByRole("button", { name: "تأكيد المسح" }).click();
  await expect(page.locator("#clear-result")).toContainText("تم مسح");
  expect(
    await page.evaluate(() => [
      localStorage.getItem("kb:saved"),
      localStorage.getItem("kb:recent"),
      sessionStorage.getItem("kb:return"),
      localStorage.getItem("unrelated"),
      sessionStorage.getItem("other"),
    ]),
  ).toEqual([null, null, null, "retained", "kept"]);
  await page.goto("/contact/");
  await expect(page.locator("#direct-contact")).toContainText("قيد التجهيز");
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
});

test("a slow reader can return to the same search without a login prompt", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 770 });
  let delayed = 0;
  await page.route("**/preview**", async (route) => {
    delayed++;
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });
  await page.goto("/library/?grade=12&semester=1");
  await expect(page.locator("#results a")).toHaveCount(1);
  await page.locator("#query").fill("فيزياء");
  expect(
    await page.evaluate(() => new URL(location.href).searchParams.get("q")),
  ).toBe("فيزياء");
  await page.locator('a[href^="/books/"]').first().click();
  await page.locator("#open").click();
  await expect(page.locator("#reader-status")).toContainText("صفحة 1 من 3");
  await page.locator("#after").click();
  await expect(page.locator("#reader-status")).toContainText("صفحة 2 من 3");
  expect(delayed).toBeGreaterThan(0);
  await page.locator("#close").click();
  await page.locator("#back").click();
  await expect(page.locator("#query")).toHaveValue("فيزياء");
  await expect(page.locator('a[href^="/books/"]').first()).toBeVisible();
});
