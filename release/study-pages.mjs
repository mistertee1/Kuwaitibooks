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
  // v11 indexes use inline resources, two QR annotations and different
  // page-tree references. Only the nine individually measured files opt in.
  const layout = row[6];
  const pageId = layout ? 22 : 8;
  const root = layout ? layout[1] : 1;
  const page = layout
    ? "\n22 0 obj\n" +
      "<</Type/Page/Resources<</ProcSet[/PDF/Text/ImageB/ImageC/ImageI]" +
      "/ExtGState<</G4 4 0 R/G11 11 0 R/G23 23 0 R>>" +
      "/XObject<</X17 17 0 R/X18 18 0 R/X24 24 0 R>>" +
      "/Font<</F6 6 0 R/F7 7 0 R/F8 8 0 R/F10 10 0 R/F12 12 0 R/F14 14 0 R>>>>" +
      "/MediaBox[0 0 594.95999 841.92]/Annots[25 0 R 26 0 R]" +
      "/Contents[" +
      refs +
      "]/Tabs/S/Parent " +
      layout[0] +
      " 0 R>>\nendobj\n"
    : "\n8 0 obj\n<< /Type /Page /MediaBox [0 0 595.28 841.89] /Rotate 0 /Resources 7 0 R /Parent 2 0 R /Contents [" +
      refs +
      "] >>\nendobj\n";
  // All nine Chromium index streams leave a .24 / -.24 transform active.
  // Undo it before shifting the rights line 83 points above the old footer.
  const stamp = layout
    ? "q 4.166667 0 0 -4.166667 0 3508 cm 1 0 0 1 0 83 cm\n" + drawing + "Q\n"
    : drawing;
  const stream =
    next +
    " 0 obj\n<< /Length " +
    stamp.length +
    " >>\nstream\n" +
    stamp +
    "endstream\nendobj\n";
  const xref =
    "xref\n" +
    pageId +
    " 1\n" +
    pad(length + 1) +
    next +
    " 1\n" +
    pad(length + page.length) +
    "trailer\n<< /Size " +
    (next + 1) +
    " /Root " +
    root +
    " 0 R /Prev " +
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
