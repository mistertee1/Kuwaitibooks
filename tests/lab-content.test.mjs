import test from "node:test";
import assert from "node:assert/strict";
import dir from "../student-lab/web/directory.json" with { type: "json" };
import { compose, material } from "../student-lab/web/compose.mjs";
test("Every available lesson and selected axis contributes real source text. Suspended content stays out.", () => {
  let active = 0,
    individual = 0,
    held = 0,
    unavailable = 0;
  for (const s of dir)
    for (const t of s.topics) {
      if (!material(s, t).length) {
        assert(t[2].every((z) => z[1]));
        unavailable++;
      } else active++;
      for (const which of ["", ...t[2].map((_, i) => String(i))]) {
        const lines = material(s, t, which);
        if (which !== "") {
          if (t[2][which][1]) {
            assert.equal(lines.length, 0);
            held++;
          } else {
            assert.equal(lines.length, 1);
            individual++;
          }
        }
        for (const kind of ["report", "project", "research"]) {
          const data = compose({ s, t, which, kind });
          if (!lines.length) {
            assert.equal(data, null);
            continue;
          }
          const v = data.blocks.map((b) => b.join("\n")).join("\n");
          assert.ok(
            data.optional.length && lines.some((x) => v.includes(x.lines[0])),
            s.id + " " + t[0],
          );
          assert.ok(
            data.source.includes(t[0]) && data.source.includes(String(s.grade)),
          );
          assert.doesNotMatch(
            v,
            /\[(?:أضف|اكتب|اشرح|لخّص|أدرج|Explain|Write|Add|Summarize|List) |workspace\/|\.json\b|undefined|_{4,}/i,
          );
          assert.ok(
            data.axis.every(
              (i) => !t[2][i][1] && (which === "" || i === Number(which)),
            ),
          );
          if (kind === "report") {
            const b = compose({ s, t, which, kind, variant: 1 });
            assert.notDeepEqual(data.blocks, b.blocks);
            assert.equal(
              data.blocks.at(-2)[0],
              s.id === "english" ? "Conclusion" : "الخاتمة",
            );
          }
        }
      }
    }
  assert.deepEqual(
    { active, individual, held, unavailable },
    { active: 562, individual: 3667, held: 24, unavailable: 4 },
  );
});
test("Grade 12 biology traces the right structures and keeps the selected axis isolated", () => {
  const s = dir.find((x) => x.grade === 12 && x.id === "biology"),
    t = s.topics.find((y) => y[0] === "الجهاز العصبي المركزي");
  const content = (which) => compose({ s, t, which }).blocks.flat().join(" ");
  assert.match(content(""), /السحايا/);
  assert.match(content("1"), /الحبل الشوكي/);
  assert.doesNotMatch(content("1"), /الجمجمة|الجافية/);
  assert.match(content("0"), /الجافية/);
  assert.doesNotMatch(content("0"), /العصبونات الحركية/);
});
