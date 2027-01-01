import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp } from "node:fs/promises";
import { studyBuild } from "./build-study.mjs";

const site = (
  await import(
    "data:text/javascript;base64," +
      Buffer.from(await studyBuild()).toString("base64")
  )
).default;
const root = "https://kuwaitibooks.com";
const out = await mkdtemp(join(tmpdir(), "student-lab-maths-"));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  const p = await browser.newPage({ acceptDownloads: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", async (r) => {
    const url = r.request().url();
    if (!url.startsWith(root + "/")) {
      errors.push("unexpected third-party request");
      return r.abort();
    }
    const response = await site.fetch(new Request(url));
    await r.fulfill({
      status: response.status,
      headers: Object.fromEntries(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
  await p.goto(root + "/student-lab/");
  await p.waitForSelector("#preview");
  await p.evaluate(() => document.fonts.ready);
  await p.locator("#grade").selectOption("12");
  await p.locator("#subject").selectOption("maths");
  await p.locator("#lesson").selectOption({ label: "نظريات الاتصال" });
  await p.locator("#axis").selectOption({ label: "اتصال تركيب الدوال" });
  for (const variant of ["0", "1", "2"]) {
    await p.locator("#variant").selectOption(variant);
    await p.locator("#create").click();
    const text = await p.locator("#edit").inputValue();
    assert.match(text, /f\(g\(0\)\)=√\(\(-3\)²\+7\)=√16=4/);
    assert.doesNotMatch(text, /جذر سالب ثلاثة غير معرّف|على الشاشة/);
    assert.equal(await p.locator("#pdf").isEnabled(), true);
    assert.equal(await p.locator("#word").isEnabled(), true);
  }
  await p.locator("#variant").selectOption("1");
  await p.locator("#create").click();
  await p.locator("#preview").screenshot({ path: join(out, "preview.png") });
  for (const [button, extension] of [
    ["pdf", "pdf"],
    ["word", "docx"],
  ]) {
    const downloaded = p.waitForEvent("download");
    await p.locator("#" + button).click();
    const file = await downloaded;
    const dest = join(out, "composition." + extension);
    await file.saveAs(dest);
    const bytes = await readFile(dest);
    assert.ok(bytes.length > 1000);
    assert.match(
      bytes.toString("latin1"),
      extension === "pdf"
        ? /^%PDF-1\.4[\s\S]*\/Count 1/
        : /^PK[\s\S]*word\/document\.xml/,
    );
  }
  await p.locator("#lesson").selectOption({ label: "النهايات" });
  await p.locator("#axis").selectOption({ label: "خواص النهايات" });
  await p.locator("#pages").selectOption("2");
  await p.locator("#variant").selectOption("0");
  await p.locator("#create").click();
  const limits = await p.locator("#edit").inputValue();
  assert.match(limits, /lim\[2f\(x\)-g\(x\)\]=2·5-\(-3\)=13/);
  assert.doesNotMatch(limits, /على الشاشة|السكريبت|المشهد|التعليق الصوتي/);
  assert.deepEqual(errors, []);
  console.log(
    "Three styles, PDF, Word and retained limits formula passed:",
    out,
  );
} finally {
  await browser.close();
}
