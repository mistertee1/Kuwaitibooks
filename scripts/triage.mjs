import { readFileSync, writeFileSync } from "node:fs";
const reviews = JSON.parse(readFileSync("docs/content-review.json"));
const files = JSON.parse(readFileSync(".private/drive.json"));
const rows = [
  "name,tested_pages,candidate_pages,pdf_pages_by_priority,confirmed_hold,manual_check",
];
let tested = 0,
  pages = 0,
  flagged = 0;
for (const file of files.sort((a, b) => a.name.localeCompare(b.name, "en"))) {
  if (!/^[0-9a-f]{64}$/.test(file.hash) || !/^[a-z0-9-]+\.pdf$/.test(file.name))
    throw Error("unexpected metadata");
  const data = JSON.parse(
    readFileSync(".private/overlap/" + file.hash + ".json"),
  );
  const manual = reviews.find(
    (m) => file.name === m.file + "-s1-inpage-solved-smart150.pdf",
  );
  const list = data.candidates.sort((a, b) => b[1] - a[1]).map((v) => v[0]);
  tested += data.tested;
  pages += list.length;
  flagged += Number(list.length > 0);
  rows.push(
    [
      file.name,
      data.tested,
      list.length,
      list.join("|"),
      manual?.decision === "hold" ? manual.pages.join("|") : "",
      manual?.decision === "manual" ? manual.pages.join("|") : "",
    ].join(","),
  );
}
writeFileSync("docs/layout-review.csv", rows.join("\n") + "\n");
console.log({ tested, pages, flagged });
