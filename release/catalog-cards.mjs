import { ar, subjects, catalogue, tracks } from "./study-model.mjs";
import {
  subjectPath,
  filename,
  studyTitle,
  esc,
  grades,
} from "./seo-titles.mjs";
import { glyph, badge, subjectIcon } from "./catalog-icons.mjs";
import roster from "./study-pages.json" with { type: "json" };

const types = new Map(catalogue.map((s) => [s.key, s.icon]));
const names = {
  memo: "ملخص",
  "quick-revision": "مراجعة سريعة",
  "question-bank": "بنك أسئلة",
  "model-exam": "نموذج اختبار",
  terms: "مصطلحات وتعاريف",
  "mind-maps": "خرائط ذهنية",
  "short-tests": "اختبارات قصيرة",
  "past-exams": "اختبارات سابقة",
  "language-functions": "الوظائف اللغوية",
};
const countText = (n, one, many) =>
  ar(n) + " " + (n >= 3 && n <= 10 ? many : one);

const filesText = (n) => countText(n, "ملفًا", "ملفات");
const gradeName = (n) => "الصف " + grades[n];

function resourceCard(v) {
  const title = esc(studyTitle(v, subjects[v.subject]));
  const short =
    names[v.key] + (v.model ? (v.model === 1 ? " · الأول" : " · الثاني") : "");
  const pages = roster[v.slug]?.[4];
  const edition =
    v.edition === "single"
      ? ""
      : '<span class="edition ' +
        v.edition +
        '">' +
        (v.edition === "solved"
          ? glyph("circle-check") + "مع الحل"
          : glyph("pen-line") + "دون حل") +
        "</span>";
  return (
    '<section class="course resource-card" data-kind="' +
    v.key +
    '">' +
    '<div class="resource-top">' +
    badge(glyph(types.get(v.key))) +
    edition +
    "</div>" +
    "<h2>" +
    short +
    '</h2><p class="file-meta">' +
    glyph("file-text") +
    (pages ? countText(pages, "صفحة", "صفحات") + " · " : "") +
    "<bdi>PDF</bdi></p>" +
    '<div class="picks resource-buttons"><a class="action primary" href="/study/' +
    esc(v.slug) +
    '/" aria-label="معاينة ' +
    title +
    '">' +
    glyph("book-open") +
    "معاينة</a>" +
    '<a class="action" href="/pdf/' +
    esc(filename(v)) +
    '" download aria-label="تنزيل ' +
    title +
    ' بصيغة PDF">' +
    glyph("download") +
    "تنزيل</a></div></section>"
  );
}

function subjectCard(r, n, showGrade) {
  const context =
    (showGrade ? gradeName(r.grade) : "") +
    (r.grade >= 11 ? (showGrade ? " · " : "") + tracks[r.track] : "");
  return (
    '<a class="subject-tile" href="' +
    esc(subjectPath(r)) +
    '">' +
    badge(subjectIcon(r.subject)) +
    "<span><strong>" +
    esc(subjects[r.subject]) +
    "</strong><small>" +
    (context ? context + " · " : "") +
    filesText(n) +
    "</small></span>" +
    glyph("chevron-left") +
    "</a>"
  );
}
export function catalogMain({ r, grade, nav, title, records, active }) {
  const focus = r?.grade || grade;
  const count = r
    ? filesText(records.length)
    : countText(
        active.filter(([x]) => !grade || x.grade === grade).length,
        "مادة",
        "مواد",
      );
  const heading =
    '<div class="catalog-heading">' +
    badge(r ? subjectIcon(r.subject) : glyph("graduation-cap")) +
    "<div><h1>" +
    esc(title) +
    "</h1><p>" +
    glyph("layers") +
    "المنهج الكويتي · " +
    count +
    "</p></div></div>";
  const list = active.filter(
    ([x]) =>
      (!focus || x.grade === focus) &&
      (!r || subjectPath(x) !== subjectPath(r)),
  );
  const subjectsBlock = !list.length
    ? ""
    : (r ? '<h2 class="other-heading">مواد الصف الأخرى</h2>' : "") +
      '<div class="subject-grid">' +
      list.map(([x, n]) => subjectCard(x, n, !focus)).join("") +
      "</div>";
  const gradesNav = r
    ? ""
    : '<nav class="grade-switch" aria-label="اختر الصف">' +
      [...new Set(active.map(([x]) => x.grade))]
        .map(
          (n) =>
            "<a " +
            ([1, 6, 10].includes(n)
              ? 'id="' +
                { 1: "primary", 6: "middle", 10: "secondary" }[n] +
                '" '
              : "") +
            (grade === n ? 'aria-current="page" ' : "") +
            'href="/grades/' +
            n +
            '">' +
            glyph("graduation-cap") +
            "الصف " +
            ar(n) +
            "</a>",
        )
        .join("") +
      "</nav>";
  const group = r
    ? records.length
      ? '<div class="group-list resource-grid">' +
        records.map(resourceCard).join("") +
        "</div>"
      : "<p>لم ترفع مذكرات هذه المادة بعد.</p>"
    : "";
  return (
    '<div class="catalog">' +
    nav +
    heading +
    gradesNav +
    group +
    subjectsBlock +
    "</div>"
  );
}
