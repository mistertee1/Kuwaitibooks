// Offline planning only. The public Worker does not import this module.
import { pathToFileURL } from "node:url";
import { grades, catalogue } from "../release/study-model.mjs";
import { curriculum } from "../release/curriculum.mjs";

const directories = new Set([
  "/",
  "/grades",
  "/study/",
  ...Object.keys(grades).map((g) => "/grades/" + g),
]);
const sections = new Set(
  catalogue.filter((s) => s.count).map((s) => "/study/" + s.key + "/"),
);

// Control and treatment use exactly the same manual inventory. The experiment
// can only add a bottom anchor on directories without download controls.
export function planFor(path, markup) {
  const off = { manual: [], testBottomAnchor: false };
  if (!(directories.has(path) || sections.has(path) || curriculum.has(path)))
    return off;
  if (
    !markup.includes('<template data-kb-slot="top"></template>') ||
    /name="robots" content="noindex|id="sheet"|data-ad-placement=/.test(markup)
  )
    return off;
  const directory = directories.has(path);
  const actions =
    /<a\b[^>]*(?:\sdownload\b|href=["'][^"']*\/(?:pdf|download|preview)\/)/i.test(
      markup,
    );
  if (directory && actions) return off;
  const manual = ["top"];
  if (directory && markup.includes('<template data-kb-slot="grid"></template>'))
    manual.push("grid");
  return { manual, testBottomAnchor: directory };
}

export function candidates() {
  return [...directories, ...sections, ...curriculum.keys()];
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { studyBuild } = await import("./build-study.mjs");
  const { files } = await import("../release/study-model.mjs");
  const { createHash } = await import("node:crypto");
  const bundle = await studyBuild();
  const site = (
    await import(
      "data:text/javascript;base64," + Buffer.from(bundle).toString("base64")
    )
  ).default;
  const raw = JSON.stringify({
    release: "study-s1",
    files: [...files.keys()].map((slug) => [slug, 8, "a".repeat(32)]),
  });
  const env = {
    ENVIRONMENT: "production",
    SEO_PUBLIC: "true",
    STUDY_PIN: createHash("sha256").update(raw).digest("hex"),
    STUDY: {
      get: async (key) =>
        key.startsWith("indexes/")
          ? {
              size: raw.length,
              arrayBuffer: async () => new TextEncoder().encode(raw).buffer,
            }
          : null,
    },
  };
  const rows = [];
  for (const path of candidates()) {
    const res = await site.fetch(
      new Request("https://kuwaitibooks.com" + path),
      env,
    );
    if (!res.ok || !res.headers.get("x-robots-tag")?.startsWith("index,"))
      throw new Error("Unexpected candidate response " + path);
    const markup = await res.text();
    const plan = planFor(path, markup);
    if (!plan.manual.length || /adsbygoogle|googlesyndication/.test(markup))
      throw new Error("Inspect page before planning " + path);
    rows.push({ path, ...plan });
  }
  console.log(JSON.stringify({ mode: "simulation", rows }, null, 2));
}
