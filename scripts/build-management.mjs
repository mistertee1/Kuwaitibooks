import { iconLinks, siteIcons } from "../release/site-icons.mjs";
import { art } from "../release/lesson-banner.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
const options = {
  bundle: true,
  platform: "browser",
  target: "es2022",
  write: false,
  minify: true,
};
const file = (p) => readFileSync(p, "base64");
export async function managementBuild() {
  const ui = await build({
    ...options,
    entryPoints: ["src/lib/admin.ts"],
    format: "iife",
  });
  const lessonAdmin = await build({
    ...options,
    entryPoints: ["release/lesson-admin.js"],
    format: "iife",
  });
  const files = {
    ...Object.fromEntries(
      siteIcons.map(({ href, type }) => [href, [type, file("public" + href)]]),
    ),
    "/": [
      "text/html; charset=utf-8",
      Buffer.from(
        readFileSync("release/management.html", "utf8")
          .replace("<!--site-icons-->", iconLinks)
          .replace("<!--lesson-art-->", art),
      ).toString("base64"),
    ],
    "/lesson-admin.js": [
      "text/javascript; charset=utf-8",
      Buffer.from(lessonAdmin.outputFiles[0].contents).toString("base64"),
    ],
    "/console.js": [
      "text/javascript; charset=utf-8",
      Buffer.from(ui.outputFiles[0].contents).toString("base64"),
    ],
    "/console.css": [
      "text/css; charset=utf-8",
      Buffer.from(
        [
          "src/styles/tokens.css",
          "release/management.css",
          "release/lesson.css",
        ]
          .map((p) => readFileSync(p, "utf8"))
          .join("\n"),
      ).toString("base64"),
    ],
    "/brand.svg": ["image/svg+xml", file("public/brand/horizontal.svg")],
  };
  for (const weight of [400, 700])
    files["/" + weight + ".woff2"] = [
      "font/woff2",
      file(
        "node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-" +
          weight +
          "-normal.woff2",
      ),
    ];
  const out = await build({
    ...options,
    entryPoints: ["release/management.mjs"],
    format: "esm",
    define: { MANAGEMENT_FILES: JSON.stringify(files) },
  });
  return out.outputFiles[0].text;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync("management-worker.mjs", await managementBuild(), {
    flag: "wx",
  });
