import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
mkdirSync(".private/stage", { recursive: true });
let manifest = {},
  filedata = {};
for (const file of readdirSync("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!file.isFile()) continue;
  let path = file.parentPath.slice(4) + "/" + file.name;
  if (
    path.startsWith("/console/") ||
    path.startsWith("/cmaps/") ||
    path.startsWith("/_astro/console.") ||
    path.startsWith("/pdf-fonts/")
  )
    continue;
  const ext = extname(path).slice(1);
  const mime = {
    js: "text/javascript",
    mjs: "text/javascript",
    png: "image/png",
    webp: "image/webp",
    html: "text/html",
    css: "text/css",
    svg: "image/svg+xml",
    webmanifest: "application/manifest+json",
    woff2: "font/woff2",
    txt: "text/plain",
  }[ext];
  if (!mime) throw Error(path);
  const data = readFileSync("dist" + path);
  const hash = createHash("sha256")
    .update(data)
    .update(ext)
    .digest("hex")
    .slice(0, 32);
  manifest[path] = { hash, size: data.length };
  filedata[hash] = [data.toString("base64"), mime];
}
// A CSS unicode-range may request additional glyphs only on some pages.
for (const path of Object.keys(manifest).filter((p) => p.endsWith(".css"))) {
  const css = readFileSync("dist" + path, "utf8");
  for (const ref of css.matchAll(
    /url\(\s*["']?([^"'()\s]+\.woff2)(?:[?#][^)"']*)?["']?\s*\)/gi,
  )) {
    const font = new URL(ref[1], "https://local.invalid" + path);
    if (
      font.origin === "https://local.invalid" &&
      !Object.hasOwn(manifest, font.pathname)
    )
      throw new Error("Missing font in staging manifest: " + font.pathname);
  }
}
writeFileSync(".private/stage/manifest.json", JSON.stringify(manifest));
writeFileSync(
  ".private/stage/files.gz",
  gzipSync(JSON.stringify(filedata), { level: 9 }),
);
console.log(Object.keys(manifest).length);
