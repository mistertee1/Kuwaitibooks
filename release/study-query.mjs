import { searchable } from "../src/lib/search.ts";
import { grades, tracks, subjects, editions } from "./study-model.mjs";

const aliases = {
  it: "حاسوب حاسبات",
  english: "انجليزي انكليزي انكليزية english",
  arabic: "عربي",
  memo: "ملخص تلخيص مذكرة مذكرات ملخصات",
  "question-bank": "بنك اسئلة",
  "model-exam": "نموذج نماذج اختبار امتحان اختبارات تجريبي تجريبية نهاية",
  "past-exams": "اختبار سابق امتحانات سابقة امتحان",
  "short-tests": "اختبار قصير",
  "mind-maps": "خريطة ذهنية جاهزة للتحميل",
  "language-functions": "language functions grade انجليزي",
  terms: "تعريف تعاريف تعريفات",
  "quick-revision": "مراجعات مراجعة",
};
const gradeWords = Object.entries(grades)
  .reverse()
  .map(([n, label]) => [Number(n), searchable(label).replace(/^ال/, "")]);
const wordIndex = new WeakMap();
function indexOf(item) {
  if (!wordIndex.has(item)) {
    wordIndex.set(
      item,
      searchable(
        [
          item.label,
          aliases[item.key],
          subjects[item.subject],
          aliases[item.subject],
          item.title,
          "الصف " +
            grades[item.grade] +
            " الفصل الدراسي الأول المنهج الكويتي pdf",
          item.grade < 6
            ? "الابتدائي"
            : item.grade < 10
              ? "المتوسط"
              : "الثانوي",
          item.grade >= 11 && item.track === "common"
            ? "مشترك علمي أدبي"
            : tracks[item.track],
          editions[item.edition],
        ].join(" "),
      ),
    );
  }
  return wordIndex.get(item);
}

// Parse grade and model separately so that e.g. ١ never matches grade ١١ or model ١.
export function studyMatcher(value) {
  let q = searchable(value)
    .replace(/(?:^| )ملخص كتاب(?= |$)/g, " ملخص")
    .replace(/(?:^| )العلمي(?= |$)/g, " علمي")
    .replace(/(?:^| )الادبي(?= |$)/g, " ادبي");
  if (/(?:^| )الفصل (?:الدراسي )?(?:الثاني|ثاني|2)(?: |$)/.test(q))
    return () => false;
  let model = 0;
  q = q.replace(
    /(?:^| )(?:ال)?نموذج (?:رقم )?(الاول|الثاني|[12])(?= |$)/,
    (_, n) => {
      model = n === "الاول" || n === "1" ? 1 : 2;
      return " نموذج ";
    },
  );
  const training = /(?:^| )(?:غير محلوله?|بدون حل|دون حل)(?= |$)/;
  const solved = /(?:^| )(?:مع الحل|محلوله?|بالحل)(?= |$)/;
  const edition = training.test(q)
    ? "unsolved"
    : solved.test(q)
      ? "solved"
      : "";
  q = q
    .replace(training, " ")
    .replace(solved, " ")
    .replace(/(?:^| )الفصل (?:الدراسي )?(?:الاول|اول|1)(?= |$)/g, " ")
    .replace(/(?:^| )(?:للصف|الصف|صف|grade)(?= |$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let grade = 0;
  for (const [number, label] of gradeWords) {
    const phrase = new RegExp("(?:^| )(?:ال)?" + label + "(?= |$)");
    if (phrase.test(q)) {
      grade = number;
      q = q.replace(phrase, " ");
      break;
    }
  }
  const words = q.split(" ").filter(Boolean);
  return (item) =>
    (!grade || item.grade === grade) &&
    (!model || item.model === model) &&
    (!edition || item.edition === edition) &&
    words.every((w) =>
      /^\d+$/.test(w) ? Number(w) === item.grade : indexOf(item).includes(w),
    );
}
