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

test("Grade 12 composition example is correct across document types, sizes and styles", () => {
  const s = dir.find((x) => x.id === "maths" && x.grade === 12),
    t = s.topics.find((x) => x[0] === "نظريات الاتصال"),
    which = String(t[2].findIndex(([name]) => name === "اتصال تركيب الدوال"));
  const body = material(s, t, which)[0].lines.join(" ");
  assert.match(body, /g\(0\)=-3/);
  assert.match(body, /f\(g\(0\)\)=√\(\(-3\)²\+7\)=√16=4/);
  assert.match(body, /وليس ما تحت الجذر/);
  for (const kind of ["report", "project", "research"])
    for (const count of [1, 2, 5])
      for (const variant of [0, 1, 2]) {
        const text = compose({ s, t, which, kind, count, variant })
          .blocks.flat()
          .join(" ");
        assert.match(text, /f\(g\(0\)\)=√\(\(-3\)²\+7\)=√16=4/);
        assert.doesNotMatch(text, /جذر سالب ثلاثة غير معرّف/);
      }
});

test("Grade 12 maths report text contains no production directions; mathematical notes survive", () => {
  const s = dir.find((x) => x.id === "maths" && x.grade === 12);
  let checked = 0;
  for (const t of s.topics)
    for (let i = 0; i < t[2].length; i++) {
      if (t[2][i][1]) continue;
      const which = String(i);
      for (const variant of [0, 1, 2]) {
        const text = compose({ s, t, which, count: 2, variant })
          .blocks.flat()
          .join(" ");
        assert.doesNotMatch(
          text,
          /على الشاشة|السكريبت|المشهد|التعليق الصوتي/,
          t[0] + " / " + t[2][i][0],
        );
      }
      checked++;
    }
  assert.equal(checked, 113);
  const t = s.topics.find((x) => x[0] === "النهايات");
  const text = compose({ s, t, which: "2", count: 2 }).blocks.flat().join(" ");
  assert.match(text, /lim\[2f\(x\)-g\(x\)\]=2·5-\(-3\)=13/);
});
