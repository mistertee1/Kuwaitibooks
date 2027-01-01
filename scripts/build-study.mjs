import labDirectory from "../student-lab/web/directory.json" with { type: "json" };
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { publicAssets } from "./build-public.mjs";
import { sections } from "../src/lib/study-sections.ts";
export async function studyBuild() {
  const resources = {};
  const load = (p) => readFileSync(p, "utf8");
  const js = "text/javascript; charset=utf-8";
  const add = (name, mime, contents, pack = false) => {
    const data = Buffer.from(contents);
    resources[name] = [
      mime,
      (pack ? gzipSync(data, { level: 9 }) : data).toString("base64"),
      pack,
    ];
  };
  const options = {
    format: "esm",
    minify: true,
    bundle: true,
    write: false,
    platform: "browser",
    target: "es2022",
  };
  const lab = await build({
    ...options,
    entryPoints: ["student-lab/web/client.mjs"],
    define: { LAB_INDEX: JSON.stringify(labDirectory) },
  });
  add("/student-lab/lab.js", js, lab.outputFiles[0].contents, true);
  add(
    "/student-lab/lab.css",
    "text/css; charset=utf-8",
    load("student-lab/web/lab.css"),
  );
  for (const [out, entry] of [
    ["filters", "study-filters"],
    ["read", "study-reader"],
    ["lessons", "lesson-client"],
    ["continuous", "continuous-reader"],
    ["student", "student-extras"],
  ]) {
    const compiled = await build({
      ...options,
      entryPoints: ["release/" + entry + ".mjs"],
      external: ["/reader/*"],
    });
    add("/" + out + ".js", js, compiled.outputFiles[0].contents);
  }
  add(
    "/study.css",
    "text/css; charset=utf-8",
    load("release/study.css") + "\n" + load("release/layout.css"),
  );
  add(
    "/continuous.css",
    "text/css; charset=utf-8",
    load("release/continuous.css"),
  );
  add("/lessons.css", "text/css; charset=utf-8", load("release/lesson.css"));
  for (const unit of ["pdf", "pdf.worker", "pdf.renderer"]) {
    const file = unit + ".min.mjs";
    add(
      "/reader/" + file,
      js,
      readFileSync("node_modules/pdfjs-dist/build/" + file),
      true,
    );
  }
  add(
    "/licenses.txt",
    "text/plain; charset=utf-8",
    ["pdfjs-dist", "lucide-static"]
      .map((p) => p + "\n" + load("node_modules/" + p + "/LICENSE"))
      .join("\n"),
  );
  const names = [
    ...sections.map((s) => s[2]),
    "house",
    "library-big",
    "languages",
    "scale",
    "landmark",
    "layers",
    "map-pin",
    "pen-tool",
    "pen-line",
    "calculator",
    "atom",
    "flask-conical",
    "leaf",
    "globe",
    "monitor",
    "brain",
    "compass",
    "book-open-text",
    "circle-check",
    "file-text",
    "bookmark",
    "book-open-check",
    "mail",
    "info",
    "cookie",
    "shield-check",
    "copyright",
    "scroll-text",
    "video",
    "eye",
    "mouse-pointer-click",
    "list",
    "search",
    "arrow-up",
    "arrow-down",
    "maximize",
    "minus",
    "plus",
    "x",
    "zoom-in",
    "zoom-out",
    "external-link",
    "arrow-left",
    "graduation-cap",
    "book-open",
    "download",
    "chevron-left",
    "chevron-right",
  ];
  const icons = Object.fromEntries(
    names.map((n) => [
      n,
      load("node_modules/lucide-static/icons/" + n + ".svg")
        .trim()
        .replace(/\s+/g, " "),
    ]),
  );
  const out = await build({
    ...options,
    entryPoints: ["release/study.mjs"],
    define: {
      PUBLIC_FILES: JSON.stringify(publicAssets()),
      STUDY_ICONS: JSON.stringify(icons),
      STUDY_ASSETS: JSON.stringify(resources),
    },
  });
  return out.outputFiles[0].text;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync("study-worker.mjs", await studyBuild(), { flag: "wx" });
