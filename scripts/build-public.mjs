// Public front door, isolated from every catalogue, storage binding and student preview.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

export function publicAssets() {
  const files = {
    "/favicon.ico": "public/favicon.ico",
    "/favicon.png": "public/favicon.png",
    "/favicon-96x96.png": "public/favicon-96x96.png",
    "/apple-touch-icon.png": "public/apple-touch-icon.png",
    "/brand/horizontal.svg": "public/brand/horizontal.svg",
    "/brand/horizontal-reverse.svg": "public/brand/horizontal-reverse.svg",
    "/brand/micro.svg": "public/brand/micro.svg",
    "/art/kuwait-book-480.webp": "public/art/kuwait-book-480.webp",
    "/art/kuwait-book-880.webp": "public/art/kuwait-book-880.webp",
    "/art/primary.webp": "public/art/primary.webp",
    "/art/middle.webp": "public/art/middle.webp",
    "/art/secondary.webp": "public/art/secondary.webp",
    "/theme.js": "public/theme.js",
    "/ad-layout-preview.js": "public/ad-layout-preview.js",
    "/400.woff2":
      "node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2",
    "/700.woff2":
      "node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2",
  };
  const assets = Object.fromEntries(
    Object.entries(files).map(([key, file]) => [
      key,
      readFileSync(file, "base64"),
    ]),
  );
  assets["/site.css"] = Buffer.from(
    ["src/styles/tokens.css", "release/public.css"]
      .map((p) => readFileSync(p, "utf8"))
      .join("\n"),
  ).toString("base64");
  return assets;
}
export async function publicBuild() {
  const assets = publicAssets();
  const out = await build({
    entryPoints: ["release/public.mjs"],
    bundle: true,
    platform: "browser",
    format: "esm",
    target: "es2022",
    write: false,
    minify: true,
    define: { PUBLIC_FILES: JSON.stringify(assets) },
  });
  return out.outputFiles[0].text;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  writeFileSync("public-worker.mjs", await publicBuild(), { flag: "wx" });
}
