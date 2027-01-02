import { material } from "./compose.mjs";
import { matchesBook } from "./central.mjs";
function clean(text) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\p{M}ـ]/gu, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
const aliases = [
  "meninges dura mater السائل الدماغي الشوكي",
  "spinal cord النخاع الشوكي",
  "gray matter grey matter white matter",
  "brain stem cerebellum hypothalamus thalamus تنظيم التنفس التوازن",
  "cerebrum cerebral cortex فصوص المخ القشرة المخية",
];
export function searchTopics(s, query) {
  const q = clean(query);
  if (q.length < 2) return [];
  const terms = q
    .split(" ")
    .filter((x) => !["عن", "تقرير", "بحث", "مشروع", "في"].includes(x));
  if (!terms.length) return [];
  const results = [];
  for (const t of s.topics) {
    if (t[2].every((x) => x[1])) continue;
    const pilot = matchesBook(s, t);
    const lesson = clean(
      t[0] + (pilot ? " cns central nervous system الجهاز العصبي المركزي" : ""),
    );
    const rank = (v) =>
      v === q
        ? 3
        : v.includes(q)
          ? 2
          : terms.every((x) => v.includes(x))
            ? 1
            : 0;
    const score = rank(lesson);
    if (score) results.push({ t, which: "", score });
    else {
      const facts = material(s, t);
      t[2].forEach(([name, held], i) => {
        if (held) return;
        const score = rank(
          clean(name + (pilot ? " " + aliases[i] : "") + " " + lesson),
        );
        if (score) results.push({ t, which: String(i), score });
        else if (
          !t[2].some((x) => x[1]) &&
          terms.join("").length >= 3 &&
          rank(clean((facts.find((x) => x.i === i)?.lines || []).join(" ")))
        )
          results.push({ t, which: String(i), score: 0.5 });
      });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 6);
}
