import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseName } from "../worker/storage.ts";

const files = JSON.parse(readFileSync(".private/drive.json"));
const digest = (s) => createHash("sha256").update(s).digest("hex");
const seen = new Set();
const reviews = JSON.parse(readFileSync("docs/content-review.json"));
const rows = [
  "source_ref,name,grade,semester,track_hint,subject_hint,bytes,pages,sha256,inspection,flags,edition,rights,review",
];
mkdirSync(".private/inspection", { recursive: true });
for (const f of files.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
  if (
    !/^[a-z0-9-]+\.pdf$/.test(f.name) ||
    !/^[0-9a-f]{64}$/.test(f.hash) ||
    !Number.isSafeInteger(f.size)
  )
    throw Error("Invalid inventory input");
  const path = ".private/originals/" + f.name;
  const meta = parseName(f.name);
  const cache = ".private/inspection/" + f.hash + ".json";
  let scan = { inspection: "metadata_only", flags: [] };
  if (existsSync(path)) {
    const actual = digest(readFileSync(path));
    if (actual !== f.hash) throw Error("Checksum mismatch");
    if (!existsSync(cache) || process.argv.includes("--refresh")) {
      const result = spawnSync(
        "python",
        ["-I", "-B", "scripts/inspect_pdf.py", path],
        {
          encoding: "utf8",
          timeout: 60000,
          env: { PATH: process.env.PATH, LANG: "C.UTF-8" },
        },
      );
      if (result.status === 0) writeFileSync(cache, result.stdout);
    }
    scan = existsSync(cache)
      ? JSON.parse(readFileSync(cache))
      : { inspection: "quarantine", flags: ["process_error"] };
    if (scan.sha256 !== f.hash || scan.bytes !== f.size) {
      scan.inspection = "quarantine";
      scan.flags.push("verify");
    }
  }
  if (seen.has(f.hash)) {
    scan.flags.push("duplicate");
    scan.inspection = "quarantine";
  }
  seen.add(f.hash);
  rows.push(
    [
      digest(f.id).slice(0, 16),
      f.name,
      meta?.grade,
      meta?.semester,
      meta?.track,
      meta?.subject,
      f.size,
      scan.pages,
      f.hash,
      scan.inspection,
      scan.flags.join("|"),
      "unverified",
      "unverified",
      reviews.some(
        (r) =>
          r.decision === "hold" &&
          f.name === r.file + "-s1-inpage-solved-smart150.pdf",
      )
        ? "hold"
        : "pending",
    ].join(","),
  );
}
writeFileSync("docs/inventory.csv", rows.join("\n") + "\n");
console.log("Rows", rows.length - 1, "distinct hashes", seen.size);
