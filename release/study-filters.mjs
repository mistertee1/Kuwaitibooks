import { searchable } from "../src/lib/search.ts";
import {
  catalogue,
  ar,
  subjects,
  tracks,
  grades,
  editions,
} from "./study-model.mjs";
const $ = (s) => document.getElementById(s);
const category = $("groups")?.dataset.category;
const tiles = [...document.querySelectorAll(".tile")];
const shown = category
  ? catalogue.filter((s) => s.key === category)
  : catalogue;
const controls = [...document.querySelectorAll("#filters select")];
const lookup = $("lookup");
const aliases = {
  it: "حاسوب حاسبات",
  geology: "جيولوجيا",
  english: "انجليزي انكليزي انكليزية english",
  memo: "ملخص مذكرة مذكرات",
  "question-bank": "بنك اسئلة",
  "model-exam": "نموذج اختبار امتحان",
  "past-exams": "اختبار سابق امتحانات سابقة",
  "short-tests": "اختبار قصير",
  "mind-maps": "خريطة ذهنية",
  "language-functions": "language functions",
  terms: "تعريف تعاريف",
  "quick-revision": "مراجعات مراجعة",
};
const groups = shown.flatMap((s) => s.rows);
const select = (k) => $("pick-" + k)?.value || "";
const accepts = (r, g, t) =>
  (!t || r.grade >= 11) &&
  (!g || String(r.grade) === g) &&
  (!t || r.track === "common" || r.track === t);
function restore() {
  const p = new URLSearchParams(location.search);
  for (const el of controls) {
    const value = p.get(el.name);
    el.value = Array.from(el.options).some((o) => o.value === value)
      ? value
      : "";
  }
  lookup.value = (
    new URLSearchParams(location.hash.slice(1)).get("q") ||
    p.get("q") ||
    ""
  ).slice(0, 65);
  draw();
}
function draw() {
  const g = select("grade"),
    v = select("version");
  const tracksMenu = $("pick-track");
  tracksMenu.parentElement.hidden = !!g && Number(g) < 11;
  if (tracksMenu.parentElement.hidden) tracksMenu.value = "";
  const t = select("track");
  const available = new Set(
    groups.filter((r) => accepts(r, g, t)).map((r) => r.subject),
  );
  const subject = $("pick-subject");
  for (const o of subject.options)
    o.hidden = o.disabled = !!o.value && !available.has(o.value);
  if (subject.value && !available.has(subject.value)) subject.value = "";
  const q = searchable(lookup.value);
  const words = q.split(" ").filter(Boolean);
  const params = new URLSearchParams();
  for (const c of controls) if (c.value) params.set(c.name, c.value);
  const base = params.size ? "?" + params : "";
  const state =
    base + (q ? "#" + new URLSearchParams({ q: lookup.value }) : "");
  history.replaceState(null, "", location.pathname + state);
  let total = 0,
    sections = 0;
  const groupEls = [...document.querySelectorAll(".course")];
  for (const s of shown) {
    let n = 0;
    s.rows.forEach((r, i) => {
      const card = groupEls[i];
      let count = 0;
      r.choices.forEach((item, j) => {
        const text = searchable(
          [
            s.label,
            aliases[s.key],
            subjects[r.subject],
            aliases[r.subject],
            r.title,
            r.grade,
            grades[r.grade],
            tracks[r.track],
            item.model,
            editions[item.edition],
          ].join(" "),
        );
        const match =
          accepts(r, g, t) &&
          (!subject.value || r.subject === subject.value) &&
          (!v || item.edition === v) &&
          words.every((w) => text.includes(w)) &&
          (!q.includes("محلول") ||
            item.edition === (q.includes("غير محلول") ? "unsolved" : "solved"));
        if (card) {
          const pick = card.querySelectorAll(".choice")[j];
          pick.hidden = !match;
          const link = pick.querySelector(".primary");
          link.href = link.pathname + state;
        }
        if (match) count++;
      });
      if (card) card.hidden = count === 0;
      n += count;
    });
    if (n) sections++;
    total += n;
    const tile = tiles.find((t) => t.dataset.key === s.key);
    if (tile) {
      tile.hidden = n === 0;
      tile.href = tile.pathname + state;
      tile.querySelector(".count").textContent =
        ar(n) + (n === 1 ? " ملف" : n < 11 ? " ملفات" : " ملفًا");
    }
  }
  const parent = document.querySelector('.crumbs a[href^="/study/"]');
  if (parent) parent.href = "/study/" + base;
  $("matches").textContent = total
    ? category
      ? "عدد الملفات المعروضة " + ar(total)
      : "الأقسام المتاحة " + ar(sections) + " · عدد الملفات " + ar(total)
    : "لا توجد ملفات مطابقة. جرّب تغيير المادة أو مسح الاختيارات.";
}
for (const c of controls) c.addEventListener("change", draw);
lookup.addEventListener("input", draw);
$("reset").onclick = () => {
  for (const c of controls) c.value = "";
  lookup.value = "";
  draw();
  lookup.focus();
};
window.addEventListener("popstate", restore);
restore();
