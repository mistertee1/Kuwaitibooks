import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import samples from "../worker/samples.json" with { type: "json" };

// A fixed, read-only check. Never derive a host, a link or a file name from a response or a workflow input.
const origin = "https://kuwaiti-books-staging.eleensd.workers.dev";
const sample = samples.find((s) => s.subject === "physics");
const book = "/api/v1/books/" + sample.id;
const checks = [
  ["home", "/", 200, async (r) => (await r.text()).includes("staging-note")],
  [
    "catalogue",
    "/api/v1/books",
    200,
    async (r) => {
      const data = await r.json();
      return (
        data.more === false &&
        data.items.length === samples.length &&
        samples.every((s) =>
          data.items.some(
            (row) =>
              row.id === s.id &&
              row.version === s.version &&
              row.kind === "demo" &&
              row.level === null,
          ),
        ) &&
        !/object_key|sha256|etag|search_key|published\//i.test(
          JSON.stringify(data),
        )
      );
    },
  ],
  ["admin-disabled", "/admin/", 403],
  ["scheduler", "/.well-known/staging-check", 204],
  [
    "robots",
    "/robots.txt",
    200,
    async (r) => /^Disallow: \/\s*$/m.test(await r.text()),
  ],
  [
    "sitemap",
    "/sitemap.xml",
    200,
    async (r) => {
      const xml = await r.text();
      return xml.includes("<urlset") && !xml.includes("<loc>");
    },
  ],
  [
    "range",
    book + "/preview?v=" + sample.version,
    206,
    async (r) =>
      r.headers.get("content-range") === "bytes 0-4/" + sample.bytes &&
      (await r.text()) === "%PDF-",
    { Range: "bytes=0-4" },
  ],
  [
    "download",
    book + "/download?v=" + sample.version,
    200,
    async (r) =>
      r.headers.get("content-type") === "application/pdf" &&
      Number(r.headers.get("content-length")) === sample.bytes &&
      createHash("sha256")
        .update(new Uint8Array(await r.arrayBuffer()))
        .digest("hex") === sample.sha256,
  ],
];

export async function probe(request = fetch) {
  const start = performance.now();
  const results = await Promise.all(
    checks.map(async ([name, path, wanted, valid, headers]) => {
      const before = performance.now();
      const row = { name, ms: 0 };
      let r;
      try {
        r = await request(origin + path, {
          method: "GET",
          headers,
          redirect: "error",
          signal: AbortSignal.timeout(25000),
        });
        if (r.status !== wanted) row.error = "HTTP " + r.status;
        else if (
          r.headers.get("x-robots-tag") !== "noindex" ||
          !/\bno-store\b/.test(r.headers.get("cache-control") || "") ||
          r.headers.get("x-frame-options") !== "DENY" ||
          r.headers.get("x-content-type-options") !== "nosniff"
        )
          row.error = "headers";
        else if (valid && !(await valid(r))) row.error = "content";
      } catch (e) {
        row.error =
          e?.name === "TimeoutError" ? "timeout" : "response unavailable";
      } finally {
        if (r?.body && !r.bodyUsed) await r.body.cancel().catch(() => {});
        row.ms = Math.round(performance.now() - before);
      }
      return row;
    }),
  );
  return {
    results,
    elapsed: Math.round(performance.now() - start),
    ok: results.every((r) => !r.error),
  };
}
export function annotations(report, drill = false) {
  return report.results
    .filter((r) => r.error)
    .map(
      (r) =>
        (drill
          ? "::warning title=KuwaitiBooks simulated outage::DRILL "
          : "::error title=KuwaitiBooks staging::") +
        r.name +
        " " +
        r.error,
    );
}

async function run(mode) {
  if (!["--drill", "--live"].includes(mode))
    throw Error("Select --drill or --live");
  const drill = mode === "--drill";
  // Reuse the real HTTP 503 and redaction path with an in-process fake origin. No network during a drill.
  const report = await probe(
    drill ? async () => new Response(null, { status: 503 }) : fetch,
  );
  const alerts = annotations(report, drill);
  if (drill) {
    if (
      report.ok ||
      alerts.length !== checks.length ||
      !alerts.every((x) => x.endsWith("HTTP 503"))
    )
      throw Error("No expected outage signal");
    console.log(alerts[0]);
    console.log(
      "DRILL PASS: all probes detected the simulated 503. No change to staging.",
    );
  } else {
    for (const a of alerts) console.log(a);
    console.log(JSON.stringify(report));
    if (!report.ok) process.exitCode = 1;
  }
  if (
    process.env.GITHUB_ACTIONS === "true" &&
    process.env.GITHUB_STEP_SUMMARY
  ) {
    const md = drill
      ? "### Alert drill\n\nSimulated HTTP 503 detected. No traffic was sent.\n"
      : "### Isolated staging checks\n\n| Check | Result | ms |\n|---|---|---:|\n" +
        report.results
          .map(
            (r) =>
              "| " + r.name + " | " + (r.error || "PASS") + " | " + r.ms + " |",
          )
          .join("\n") +
        "\n";
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(process.argv[2]);
