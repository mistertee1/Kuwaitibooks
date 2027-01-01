import test from "node:test";
import assert from "node:assert/strict";
import dir from "../student-lab/web/directory.json" with { type: "json" };
import { compose, material } from "../student-lab/web/compose.mjs";
import { searchTopics } from "../student-lab/web/lookup.mjs";
import { folios, rephrase } from "../student-lab/web/central.mjs";
const s = dir.find((x) => x.grade === 12 && x.id === "biology"),
  t = s.topics.find((x) => x[0] === "الجهاز العصبي المركزي");
test("Book and PDF locators, three phrasings, exact scopes and holds", () => {
  const loc = ["37–38", "39", "39–40", "40–41", "41–42"];
  for (const [i, ref] of loc.entries()) {
    const which = String(i);
    const a = material(s, t, which);
    assert.equal(folios(a), ref);
    assert.equal(
      folios(a, 4),
      ref
        .split("–")
        .map((x) => Number(x) + 4)
        .join("–"),
    );
    const forms = [0, 1, 2].map((variant) =>
      compose({ s, t, which, variant, count: 5 }),
    );
    assert.equal(new Set(forms.map((d) => d.blocks[1][1])).size, 3);
    assert.ok(
      forms.every(
        (d) =>
          d.source.includes("ص " + ref.replace("–", " إلى ") + ".") &&
          d.pageGroups.length === 1,
      ),
    );
  }
  const held = structuredClone(t);
  held[2][1][1] = true;
  assert.equal(compose({ s, t: held, which: "1" }), null);
  assert.equal(
    searchTopics({ ...s, topics: [held] }, "الحبل الشوكي").length,
    0,
  );
});
test("Searching uses subject scope, aliases and Arabic normalization", () => {
  for (const [q, which] of [
    ["CNS", ""],
    ["spinal cord", "1"],
    ["الحَبْل الشوكي", "1"],
    ["المادة الرماديه", "2"],
    ["meninges", "0"],
  ]) {
    assert.ok(
      searchTopics(s, q).some((r) => r.t === t && r.which === which),
      q,
    );
  }
  assert.deepEqual(searchTopics(s, "<nonexistent>12345"), []);
});
test("Projects and reports use the intended length, distinct tasks and editable paragraphs", () => {
  for (const count of [1, 2])
    for (const kind of ["report", "project", "research"])
      for (const focus of ["compare", "functions", "overview"]) {
        const d = compose({ s, t, count, kind, focus });
        assert.equal(d.pageGroups.length, count);
        const text = d.blocks.flat().join("\n");
        assert.equal(text.includes("النتيجة المتوقعة"), kind === "project");
        if (focus === "compare") {
          assert.deepEqual(d.axis, [1, 2]);
          assert.doesNotMatch(text, /العنكبوتية|اتزان الجسم/);
        }
        if (focus === "functions") assert.match(text, /الكرة/);
        assert.equal(d.blocks.at(-1)[0], "المراجع");
      }
  const d = compose({ s, t }),
    str = d.blocks.flat().join("\n") + "\nنصي الخاص";
  const r = rephrase(str, str.indexOf("الجمجمة"), d.axis);
  assert.ok(r.value.endsWith("نصي الخاص") && r.value !== str);
  assert.equal(rephrase(str, str.length, d.axis), null);
});
