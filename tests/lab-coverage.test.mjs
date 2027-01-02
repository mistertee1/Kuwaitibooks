import test from "node:test";
import assert from "node:assert/strict";
import base from "../student-lab/web/directory.json" with { type: "json" };
import { directory } from "../student-lab/web/literary.mjs";
import { material, compose, restyle } from "../student-lab/web/compose.mjs";
import { matchesBook } from "../student-lab/web/central.mjs";
import { inTrack, locators } from "../student-lab/web/scope.mjs";
import { searchTopics } from "../student-lab/web/lookup.mjs";
const all = directory(base);
test("Every subject has a page-specific activity, manual and withheld books use other sources", () => {
  let active = 0,
    topics = 0,
    linked = 0,
    exercises = 0,
    book = 0,
    matched = 0;
  assert.equal(new Set(all.map((s) => s.id + s.grade)).size, 120);
  for (const s of all) {
    let located = false;
    for (const t of s.topics) {
      topics++;
      const src = material(s, t);
      const points = locators(s, t, src);
      matched += points.filter((x) => !x.direct).length;
      if (!src.length) continue;
      active++;
      const cns = matchesBook(s, t);
      if (!cns && !src.some((x) => x.page)) continue;
      located = true;
      linked++;
      const d = compose({ s, t });
      assert.match(d.source, /صفحة الملف|صفحات الملف|ص 37|PDF p\./);
      const fromBook =
        cns || src.some((x) => x.page && !x.origin && s.origin !== "memo");
      if (fromBook) book++;
      exercises += cns ? src.length : src.filter((x) => x.page).length;
      if (
        [
          "watani5",
          "science9",
          "physics10",
          "maths11",
          "it12",
          "statistics12",
          "geography12",
        ].includes(s.id + s.grade)
      )
        assert.equal(fromBook, false);
      for (const x of src.filter((x) => x.page)) {
        const item = compose({ s, t, which: String(x.i) });
        assert.deepEqual(item.axis, [x.i]);
        assert(item.source.includes(String(x.page)));
      }
    }
    assert.ok(located, s.id + s.grade);
  }
  assert.deepEqual(
    { topics, active, linked, book, exercises },
    { topics: 584, active: 580, linked: 120, book: 113, exercises: 154 },
  );
  assert(matched > 650);
});
test("Literary, science and shared subjects are separate. Suspended maths is not mapped to statistics.", () => {
  const list = (grade, mode) =>
    all.filter((s) => s.grade === grade && inTrack(s, mode)).map((s) => s.id);
  assert(list(11, "literary").includes("mathLit"));
  assert(!list(11, "literary").includes("maths"));
  assert(!list(12, "literary").includes("mathLit"));
  assert(list(12, "literary").includes("statistics"));
  assert(!list(12, "science").includes("statistics"));
  assert(list(12, "science").includes("maths"));
  for (const mode of ["literary", "science"])
    assert(list(11, mode).includes("arabic"));
});
test("Free text search, requirements, edit protection and source selection", () => {
  const s = all.find((x) => x.id === "science" && x.grade === 2),
    t = s.topics[0];
  assert(
    searchTopics(s, "تهب الرياح").some((r) => r.which === "0" && r.t === t),
  );
  const d = compose({ s, t }),
    qa = compose({ s, t, focus: "questions" }),
    project = compose({ s, t, focus: "practice" });
  assert.notDeepEqual(qa.blocks, d.blocks);
  assert.notDeepEqual(project.blocks, d.blocks);
  const body = d.optional[0][1];
  assert(restyle(body, 1, d, s).value.startsWith("• "));
  assert.equal(restyle(body + " تعديلي", 1, d, s), null);
  const other = compose({ s, t, which: "1" });
  assert(!other.source.includes("نشاط من الكتاب"));
});
