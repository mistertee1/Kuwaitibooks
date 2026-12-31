// Run with Node 24 and Playwright Chromium. Intercept all requests in memory.
import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { studyBuild } from "./build-study.mjs";
const compiled = await studyBuild();
const site = (
  await import(
    "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
  )
).default;
const doc = await PDFDocument.create();
for (let i = 1; i <= 92; i++) {
  const p = doc.addPage(i === 30 ? [842, 595] : [595, 842]);
  p.drawText([45, 72].includes(i) ? "topic" : "example " + i, {
    x: 60,
    y: 380,
  });
}
const bytes = Buffer.from(await doc.save());
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const root = "https://kuwaitibooks.com";
try {
  const page = await browser.newPage({
    acceptDownloads: true,
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== root) {
      errors.push(url.hostname);
      return route.abort();
    }
    if (/^\/(preview|download)\//.test(url.pathname))
      return route.fulfill({
        body: bytes,
        contentType: "application/pdf",
        headers: url.pathname.startsWith("/download/")
          ? { "content-disposition": "attachment; filename=fixture.pdf" }
          : {},
      });
    const res = await site.fetch(new Request(url), {
      ENVIRONMENT: "production",
      SEO_PUBLIC: "false",
    });
    return route.fulfill({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: Buffer.from(await res.arrayBuffer()),
    });
  });
  const ready = (n) =>
    page.waitForSelector('[data-page="' + n + '"] canvas#sheet');
  await page.goto(root + "/study/memo/12/common/arabic/solved/");
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await ready(1);
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector(".pdf-tools").scrollWidth <=
            document.querySelector(".pdf-tools").clientWidth,
      ),
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#next");
  await ready(2);
  await page.fill("#pn", "١٧");
  await page.press("#pn", "Enter");
  await ready(17);
  await page.click("#index-toggle");
  await page.locator("#page-list button").nth(39).click();
  await ready(40);
  await page.locator("#book-view").evaluate((el) => {
    el.scrollTop += el.querySelector(".pdf-page").clientHeight + 14;
  });
  await ready(41);
  await page.click("#plus");
  await ready(41);
  await page.selectOption("#fit", "width");
  await ready(41);
  await page.click("#find-toggle");
  await page.fill("#find-input", "topic");
  await page.press("#find-input", "Enter");
  await ready(45);
  await page.waitForSelector(".pdf-page mark");
  await page.press("#find-input", "Enter");
  await ready(72);
  await page.click("#find-prev");
  await ready(45);
  await page.click("#find-close");
  await page.click("#expand");
  await page.waitForSelector('#expand[aria-pressed="true"]');
  await ready(45);
  await page.click("#expand");
  await page.waitForSelector('#expand[aria-pressed="false"]');
  await ready(45);
  await page.reload();
  await ready(45);
  assert.ok((await page.locator(".pdf-page canvas").count()) <= 5);
  await page.locator("#book-view").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await ready(92);
  await page.click("#prev");
  await ready(91);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.locator('a[href^="/download/"]').first().click(),
  ]);
  assert.deepEqual(await readFile(await file.path()), bytes);
  await page.click("#go-back");
  await page.waitForSelector("#lookup");
  assert.deepEqual(errors, []);
  console.log("Continuous reader journey passed");
} finally {
  await browser.close();
}
