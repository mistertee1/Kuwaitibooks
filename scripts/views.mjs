import sharp from "sharp";
import { readdirSync, mkdirSync } from "node:fs";
mkdirSync("docs/review", { recursive: true });
const path = "test-results/views/";
for (const file of readdirSync(path).filter((s) =>
  /^(home|library|admin|book|reader|night)-(390|1440)\.png$/.test(s),
)) {
  await sharp(path + file)
    .webp({ lossless: true })
    .toFile("docs/review/" + file.replace(".png", ".webp"));
}
