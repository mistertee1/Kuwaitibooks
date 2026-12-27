import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
const t = JSON.parse(readFileSync("src/styles/tokens.json"));
function l(h) {
  const c = (t[h.slice(6, -1)] || h)
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] + 0.05;
}
test("contrast including field edges", () => {
  for (const theme of [t.light, t.dark]) {
    for (const bg of ["page", "paper", "tint"])
      for (const fg of ["ink", "accent", "muted", "edge"]) {
        const r = l(theme[bg]) / l(theme[fg]);
        assert.ok(
          Math.max(r, 1 / r) >= (fg === "edge" ? 3 : 4.5),
          fg + " " + bg + " " + r,
        );
      }
  }
  assert.ok(l(t.white) / l(t["brand-primary"]) >= 4.5);
  assert.ok(l(t["brand-energy"]) / l(t["brand-ink"]) >= 4.5);
});
test("local outlined logos, correct raster sizes", async () => {
  const d = "public/brand/";
  for (const file of readdirSync(d).filter((n) => n.endsWith(".svg")))
    assert.doesNotMatch(
      readFileSync(d + file, "utf8"),
      /<script|<foreignObject|on\w+=|href=|<text|url\(/i,
    );
  for (const size of [16, 32, 192, 512]) {
    const m = await sharp(
      d + (size < 100 ? "favicon-" : "icon-") + size + ".png",
    ).metadata();
    assert.equal(m.width, size);
    assert.equal(m.height, size);
  }
});

test("transparent local artwork fits the phone and desktop transfer budgets", async () => {
  const bytes = {};
  for (const [file, width, height] of [
    ["primary", 176, 176],
    ["middle", 176, 176],
    ["secondary", 176, 176],
    ["kuwait-book-480", 480, 316],
    ["kuwait-book-880", 880, 579],
  ]) {
    const data = readFileSync("public/art/" + file + ".webp");
    const meta = await sharp(data).metadata();
    assert.deepEqual(
      [meta.width, meta.height, meta.hasAlpha, meta.format],
      [width, height, true, "webp"],
    );
    bytes[file] = data.length;
  }
  const icons = bytes.primary + bytes.middle + bytes.secondary;
  assert.ok(icons + bytes["kuwait-book-480"] < 80 * 1024);
  assert.ok(icons + bytes["kuwait-book-880"] < 150 * 1024);
});
