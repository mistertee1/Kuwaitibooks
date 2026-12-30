import roster from "./study-pages.json" with { type: "json" };
import { drawing } from "./rights-line.mjs";

// Generated from the verified index pages. Keep the PDF page tree, old streams,
// footer QR codes and all other objects. Append a single incremental update.
// All offsets below are in bytes because the drawing is ASCII hex, not UTF-8.
const bytes = new TextEncoder();
const pad = (offset) => String(offset).padStart(10, "0") + " 00000 n \n";
export function supplement(slug, length) {
  const row = roster[slug];
  if (!row || length !== row[0]) return new Uint8Array();
  const [, next, prev, ids] = row;
  const refs = [...ids, next].map((x) => x + " 0 R").join(" ");
  const page =
    "\n8 0 obj\n<< /Type /Page /MediaBox [0 0 595.28 841.89] /Rotate 0 /Resources 7 0 R /Parent 2 0 R /Contents [" +
    refs +
    "] >>\nendobj\n";
  const stream =
    next +
    " 0 obj\n<< /Length " +
    drawing.length +
    " >>\nstream\n" +
    drawing +
    "endstream\nendobj\n";
  const xref =
    "xref\n8 1\n" +
    pad(length + 1) +
    next +
    " 1\n" +
    pad(length + page.length) +
    "trailer\n<< /Size " +
    (next + 1) +
    " /Root 1 0 R /Prev " +
    prev +
    " >>\nstartxref\n" +
    (length + page.length + stream.length) +
    "\n%%EOF\n";
  return bytes.encode(page + stream + xref);
}

const formats = {
  memo: "تجمع هذه المذكرة أهم أفكار الدروس في",
  "question-bank": "تدرّب على أسئلة تشمل",
  "quick-revision": "راجع قبل الاختبار موضوعات منها",
  "mind-maps": "تتبّع الروابط بين الأفكار في خرائط تتناول",
  "short-tests": "اختبر فهمك في موضوعات منها",
  "model-exam": "من موضوعات أسئلة هذا النموذج",
  terms: "تعرّف على المصطلحات الأساسية في",
  "past-exams": "من الموضوعات الواردة في أسئلة هذه المجموعة",
  "language-functions": "تدرّب على استخدام الإنجليزية في مواقف تتناول",
};
export function introduction(v, ar) {
  const [, , , , pages, labels] = roster[v.slug];
  return (
    formats[v.key] +
    " " +
    labels.slice(0, -1).join("، ") +
    " و" +
    labels.at(-1) +
    ". " +
    (v.edition === "unsolved"
      ? "جرّب الحل بنفسك قبل مقارنة إجاباتك."
      : v.edition === "solved"
        ? "قارن خطواتك بالإجابات بعد المحاولة."
        : "") +
    " عدد الصفحات " +
    ar(pages) +
    "."
  );
}
