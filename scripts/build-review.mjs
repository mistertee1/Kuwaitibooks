import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const read = (p) => readFileSync(p, "utf8");
export async function reviewBuild() {
  const css = read("src/styles/site.css");
  const start = css.indexOf("/* Amasy-inspired");
  const slots = read("release/public.css");
  const pos = slots.indexOf(".kb-ad-preview-note");
  if (start < 0 || pos < 0) throw Error("Review layout missing");
  const bundle = await build({
    entryPoints: ["worker/staging.ts"],
    minify: true,
    bundle: true,
    platform: "browser",
    target: "es2022",
    format: "esm",
    write: false,
    define: {
      REVIEW_STYLE: JSON.stringify(
        [css.slice(start), slots.slice(pos), read("release/layout.css")].join(
          "\n",
        ),
      ),
      REVIEW_SCRIPT: JSON.stringify(read("public/ad-layout-preview.js")),
    },
  });
  return bundle.outputFiles[0].text;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync("review-worker.mjs", await reviewBuild(), { flag: "wx" });
