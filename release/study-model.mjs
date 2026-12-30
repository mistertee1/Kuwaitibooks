import { sections, subjects } from "../src/lib/study-sections.ts";
import lowerGrades from "./study-grades.json" with { type: "json" };
import senior from "../src/lib/study-index.json" with { type: "json" };
export { sections, subjects };
const groups = [...senior, ...lowerGrades];
export const ar = (n) =>
  String(n).replace(/\d/g, (i) => "٠١٢٣٤٥٦٧٨٩"[Number(i)]);
export const grades = {
  12: "الثاني عشر",
  11: "الحادي عشر",
  10: "العاشر",
  9: "التاسع",
  8: "الثامن",
  7: "السابع",
  6: "السادس",
  5: "الخامس",
  4: "الرابع",
  3: "الثالث",
  2: "الثاني",
  1: "الأول",
};
export const tracks = { science: "علمي", literary: "أدبي", common: "مشترك" };
export const editions = {
  single: "نسخة واحدة",
  solved: "محلولة",
  unsolved: "غير محلولة",
};
export const files = new Map();
export const catalogue = sections.map(([key, label, icon, hint]) => {
  const rows = [];
  for (const { grade, track, subject, past, available } of groups) {
    if (
      !available &&
      ((key === "past-exams" && !past) ||
        (key === "language-functions" && subject !== "english"))
    )
      continue;
    const versions = ["terms", "mind-maps", "quick-revision"].includes(key)
      ? ["single"]
      : ["solved", "unsolved"];
    for (const model of key === "model-exam" ? [1, 2] : [0]) {
      const title =
        subjects[subject] +
        (model ? " · النموذج " + (model === 1 ? "الأول" : "الثاني") : "");
      const choices = versions
        .filter(
          (v) =>
            !available ||
            available.includes(key + "_" + (model ? model + "-" : "") + v),
        )
        .map((edition) => {
          const slug = [
            key,
            grade,
            track,
            subject,
            (model ? model + "-" : "") + edition,
          ].join("/");
          if (files.has(slug) || !subjects[subject] || !grades[grade])
            throw Error("Invalid study group");
          const item = {
            key,
            label,
            slug,
            grade,
            track,
            subject,
            title,
            model,
            edition,
          };
          files.set(slug, item);
          return item;
        });
      if (choices.length)
        rows.push({ grade, track, subject, title, model, choices });
    }
  }
  rows.sort((a, b) => b.grade - a.grade);
  return {
    key,
    label,
    icon,
    hint,
    rows,
    count: rows.reduce((n, r) => n + r.choices.length, 0),
  };
});
