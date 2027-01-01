import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { files } from "../release/study-model.mjs";
import { subjectPath } from "../release/seo-titles.mjs";
// Explicit public projection. Never ship raw knowledge, registry, notes, draft
// answers, private filenames, assets or unchecked page references.
export function labDirectory(root) {
  const dir = [];
  for (const f of readdirSync(root).sort()) {
    if (!/^[a-z]+\d+-knowledge\.json$/.test(f)) continue;
    const {
      grade,
      subject: id,
      subject_ar: name,
      lessons,
      semester,
    } = JSON.parse(readFileSync(root + f, "utf8"));
    if (semester !== 1 || !name || grade < 1 || grade > 12) throw Error(f);
    const rows = [...files.values()].filter(
      (r) =>
        r.grade === grade &&
        r.subject === ({ maths: "math" }[id] || id) &&
        r.track !== "literary",
    );
    const links = rows.length ? [["صفحة المادة", subjectPath(rows[0])]] : [];
    for (const [key, text] of [
      ["memo", "ملخص"],
      ["short-tests", "اختبار قصير"],
      ["past-exams", "اختبارات سابقة"],
    ]) {
      const r = rows.find((r) => r.key === key);
      if (r) links.push([text, "/study/" + r.slug + "/"]);
    }
    const topics = lessons.map((l) => {
      const english = id === "english",
        name = english ? l.title.split(/\s+[—–-]\s+/).at(-1) : l.title;
      if (!name || /https?:|@|\.pdf|workspace|[<>]/i.test(name)) throw Error(f);
      const axes = l.concepts.map((c) => {
        let title = c.title.trim();
        if (english)
          title =
            title
              .split(/\s+[—–-]\s+/)
              .reverse()
              .find((t) => /[A-Za-z]/.test(t) && !/[ء-ي]/.test(t)) || name;
        if (!title || /https?:|@|\.pdf|workspace|[<>]/i.test(title))
          throw Error(f);
        return [
          title,
          Boolean(c.suspendedNote) ||
            (grade === 12 &&
              id === "biology" &&
              ["2-1", "2-2", "2-3"].includes(String(l.lesson))),
        ];
      });
      return [
        name,
        l.concepts
          .filter((c) => c.reviewStatus === "approved" && !c.suspendedNote)
          .flatMap((c) => c.canonicalFacts || []),
        axes,
      ];
    });
    dir.push({ grade, id, name, topics, links });
  }
  return dir;
}

// Regenerate from a separate review checkout. Only the inspected directory
// belongs in the public build.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const data = labDirectory(process.argv[2] + "/");
  if (data.length !== 110)
    throw Error("Review coverage before replacing the directory");
  process.stdout.write(JSON.stringify(data) + "\n");
}
