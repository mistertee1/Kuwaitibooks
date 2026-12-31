// اختبارات مختبر الطالب الذكي — تُشغَّل بـ: bun tests/lab.test.ts [outDir]
// تولّد عينات PDF/DOCX فعلية في outDir لفحصها بـ validate_exports.py وpdfinfo.
import { generate, DEFAULT_SETTINGS, cleanText, PALETTES, matchFreeTopic, predictLayout, type Settings, type DocType } from "../client/src/generate";
import { KNOWLEDGE, KNOWLEDGE_STATS, PENDING_SUBJECTS, findSubject, subjectsForGrade } from "../client/src/knowledge-all";
import { buildPdf } from "../client/src/pdf";
import { buildDocx, type DocBlock } from "../client/src/docx";
import { TEMPLATES } from "../client/src/templates";
import { BIOLOGY, ENGLISH } from "../client/src/knowledge";

const outDir = process.argv[2] ?? "/tmp/student-lab-out";
await Bun.$`mkdir -p ${outDir}`.quiet();
const fonts = {
  regular: new Uint8Array(await Bun.file(new URL("../client/src/assets/IBMPlexSansArabic-Regular.ttf", import.meta.url)).arrayBuffer()),
  bold: new Uint8Array(await Bun.file(new URL("../client/src/assets/IBMPlexSansArabic-Bold.ttf", import.meta.url)).arrayBuffer()),
};
// صورة اختبار RGB صغيرة (تدرج) بديلة عن رسم SVG في بيئة الاختبار
const imgW = 320, imgH = 180;
const rgb = new Uint8Array(imgW * imgH * 3);
for (let y = 0; y < imgH; y++) for (let x = 0; x < imgW; x++) {
  const i = (y * imgW + x) * 3;
  rgb[i] = 8 + Math.floor((x / imgW) * 60); rgb[i + 1] = 102 + Math.floor((y / imgH) * 80); rgb[i + 2] = 90;
}
const testImage = { rgb, w: imgW, h: imgH };

let pass = 0, fail = 0;
const results: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  if (ok) { pass++; results.push(`PASS ${name} ${detail}`); }
  else { fail++; results.push(`FAIL ${name} ${detail}`); }
}
const meta = (st: Settings, subjectName: string): [string, string][] => st.subject === "english"
  ? [["Student", st.student || "—"], ["Class", st.classSection || "—"], ["Subject", "English"]]
  : [["إعداد الطالب", st.student || "—"], ["الصف والشعبة", st.classSection || "—"], ["المادة", subjectName]];

async function exportBoth(label: string, st: Settings) {
  const g = generate(st);
  const doc = g.doc;
  const { blob, pages } = await buildPdf({
    title: doc.title, topic: doc.topic, rtl: doc.rtl, cover: st.cover,
    metaRows: meta(st, doc.subjectName), sections: doc.sections,
    conclusion: doc.conclusion, references: doc.references,
    caption: doc.figureCaption, accent: "#08665A", deep: "#142D35",
    image: testImage, imageScale: st.pages === 1 ? (st.docType === "project" ? 0.22 : 0.5) : 0.6,
  }, fonts);
  await Bun.write(`${outDir}/${label}.pdf`, blob);
  const blocks: DocBlock[] = [
    { kind: "title", text: doc.title }, { kind: "subtitle", text: doc.topic },
    ...meta(st, doc.subjectName).map(([k, v]) => ({ kind: "meta" as const, lead: k, text: `${k}: ${v}` })),
  ];
  if (st.cover) blocks.splice(2, 0, { kind: "pagebreak" });
  doc.sections.forEach((sec, i) => {
    blocks.push({ kind: "heading", text: sec.heading });
    sec.paras.forEach((p) => blocks.push({ kind: "para", lead: p.lead, text: p.text }));
    (sec.bullets ?? []).forEach((b) => blocks.push({ kind: "bullet", lead: b.lead, text: b.text }));
    if (sec.table) blocks.push({ kind: "table", head: sec.table.head, rows: sec.table.rows });
    if (i === 0) blocks.push({ kind: "image" }, { kind: "caption", text: doc.figureCaption });
  });
  blocks.push({ kind: "heading", text: doc.rtl ? "الخاتمة" : "Conclusion" }, { kind: "para", text: doc.conclusion });
  blocks.push({ kind: "heading", text: doc.rtl ? "المراجع والمصادر" : "References" });
  doc.references.forEach((r, i) => blocks.push({ kind: "para", lead: `${i + 1}.`, text: r }));
  // PNG صغير صالح للتضمين في DOCX (1x1 شفاف ممدد بالعرض)
  const png1 = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII="), (c) => c.charCodeAt(0));
  await Bun.write(`${outDir}/${label}.docx`, buildDocx(blocks, { rtl: doc.rtl, accent: "08665A", imagePng: png1, imageW: 380, imageH: 214 }));
  return { g, pages };
}

// مصفوفة الأنواع × الصفحات × الغلاف (أحياء 12)
for (const docType of ["report", "project", "research"] as DocType[]) {
  for (const pages of [1, 2, 3, 5, 10]) {
    for (const cover of [false, true]) {
      const st = { ...DEFAULT_SETTINGS, docType, pages, cover, student: "طالب تجريبي طويل الاسم جداً للاختبار", classSection: "12/1" };
      const { g, pages: pdfPages } = await exportBoth(`${docType}-${pages}${cover ? "-cover" : ""}`, st);
      const expected = pages + (cover ? 1 : 0);
      check(`GEN ${docType} p${pages}${cover ? "+cover" : ""}`, pdfPages === expected,
        `pdf=${pdfPages} expected=${expected} words=${g.doc.words} sections=${g.doc.sections.length}`);
      check(`GEN ${docType} p${pages} structure`,
        g.doc.conclusion.length > 20 && g.doc.references.length >= 2 &&
        g.doc.sections.every((s) => !/^(الموضوع|النقطة الأولى)$/.test(s.heading)) &&
        g.doc.title.includes(docType === "report" ? "تقرير عن مادة الأحياء" : docType === "project" ? "مشروع عن مادة الأحياء" : "بحث عن مادة الأحياء"));
    }
  }
}
// إنجليزية LTR
for (const pages of [1, 2, 3]) {
  const st = { ...DEFAULT_SETTINGS, subject: "english", lessonId: ENGLISH[0]?.id ?? "", pages, student: "Test Student", classSection: "12/2" };
  const { g, pages: pdfPages } = await exportBoth(`english-${pages}`, st);
  check(`EN p${pages}`, pdfPages === pages && !g.doc.rtl && g.doc.title === "English Report", `pdf=${pdfPages}`);
}
// قوالب
for (const t of TEMPLATES) {
  const st = { ...DEFAULT_SETTINGS, templateId: t.id, grade: Math.min(12, t.gradeFrom + 2), pages: 2, student: "طالبة تجريبية", classSection: "6/3" };
  const { g, pages: pdfPages } = await exportBoth(`tpl-${t.id}`, st);
  check(`TPL ${t.id}`, g.coverage === "template" && pdfPages === 2, `pdf=${pdfPages} title=${g.doc.title}`);
}
// موضوع حر مطابق / خارج التغطية / مختلط اللغة
{
  const g1 = generate({ ...DEFAULT_SETTINGS, freeTopic: "الخلية العصبية" });
  check("FREE synonym neuron", g1.coverage !== "skeleton", g1.doc.topic);
  const g2 = generate({ ...DEFAULT_SETTINGS, freeTopic: "ترشيد الماء" });
  check("FREE template water", g2.coverage === "template", g2.doc.topic);
  const g3 = generate({ ...DEFAULT_SETTINGS, freeTopic: "نظرية الأوتار الفائقة" });
  check("FREE out-of-coverage skeleton", g3.coverage === "skeleton" && g3.unapplied.length > 0);
  const g4 = generate({ ...DEFAULT_SETTINGS, freeTopic: "Neuron الخلية العصبية" });
  check("FREE mixed language", g4.coverage !== "skeleton", g4.doc.topic);
}
// تعليمات المعلم
{
  const g = generate({ ...DEFAULT_SETTINGS, teacher: "ركز على الوظائف وأضف مقارنة وأمثلة" });
  check("TEACHER applied", g.applied.length >= 3, g.applied.join("،"));
  const g2 = generate({ ...DEFAULT_SETTINGS, teacher: "اجعل النص بالفرنسية وبخط كبير جداً" });
  check("TEACHER unapplied honest", g2.unapplied.length > 0);
  check("TEACHER not printed", !JSON.stringify(g.doc.sections).includes("ركز على الوظائف"));
}
// خصوصية: الاسم/الشعبة لا يدخلان التوليد
{
  const a = generate({ ...DEFAULT_SETTINGS, student: "اسم سري فريد XYZ", classSection: "99/9" });
  check("PRIVACY name not in doc", !JSON.stringify(a.doc).includes("اسم سري فريد") && !JSON.stringify(a.doc).includes("99/9"));
}
// أمان: XSS وتنقية
{
  const evil = `<script>alert(1)</script><img src=x onerror=alert(2)>`;
  const g = generate({ ...DEFAULT_SETTINGS, freeTopic: evil, teacher: evil });
  check("XSS topic kept as text", g.doc.topic.includes("<script>") === false || g.coverage === "skeleton");
  check("XSS cleanText strips controls", cleanText("a\u0000b\u001fc", 10) === "abc");
  const { blob } = await buildPdf({ title: evil, topic: evil, rtl: true, cover: false, metaRows: [["x", evil]],
    sections: [{ id: "s", heading: evil, paras: [{ text: evil }] }], conclusion: evil, references: [evil],
    caption: evil, accent: "#08665A", deep: "#142D35", image: null, imageScale: 0.6 }, fonts);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  check("XSS pdf built safely", bytes.length > 1000 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-");
}
// معرفة: 14 درساً وكل درس مفاهيم وجدول وصورة
check("KB biology 14 lessons", BIOLOGY.length === 14, `concepts=${BIOLOGY.reduce((n, l) => n + l.concepts.length, 0)}`);
check("KB every lesson complete", BIOLOGY.every((l) => l.concepts.length >= 3 && l.table.rows.length >= 2 && l.figureCaption.length > 10));
check("KB templates 8", TEMPLATES.length === 9);
// صياغة أخرى مختلفة بنفس الحقائق
{
  const a = generate({ ...DEFAULT_SETTINGS, variant: 0 });
  const b = generate({ ...DEFAULT_SETTINGS, variant: 1 });
  check("VARIANT differs", a.doc.sections[0]?.paras[0]?.text !== b.doc.sections[0]?.paras[0]?.text);
}
// 20 لوناً: عدد وتباين WCAG AA وتصدير عينة
{
  const entries = Object.entries(PALETTES);
  check("COLORS count 20", entries.length === 20, entries.map(([, v]) => v.name).join("، "));
  check("COLORS default emerald", PALETTES.emerald?.accent === "#08665A" && DEFAULT_SETTINGS.color === "emerald");
  const lum = (h: string) => { const rgb = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * (rgb[0] ?? 0) + 0.7152 * (rgb[1] ?? 0) + 0.0722 * (rgb[2] ?? 0); };
  const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const [k, v] of entries) {
    check(`COLOR ${k} AA`, contrast(v.accent, "#FFFFFF") >= 4.5 && contrast(v.deep, "#FFFFFF") >= 4.5,
      `accent=${contrast(v.accent, "#FFFFFF").toFixed(2)} deep=${contrast(v.deep, "#FFFFFF").toFixed(2)}`);
  }
  for (const k of ["crimson", "indigo", "olive"]) {
    const pal = PALETTES[k]!;
    const g = generate({ ...DEFAULT_SETTINGS, color: k, pages: 1 });
    const { blob, pages } = await buildPdf({ title: g.doc.title, topic: g.doc.topic, rtl: true, cover: false,
      metaRows: meta(DEFAULT_SETTINGS, g.doc.subjectName), sections: g.doc.sections, conclusion: g.doc.conclusion,
      references: g.doc.references, caption: g.doc.figureCaption, accent: pal.accent, deep: pal.deep,
      image: testImage, imageScale: 0.5 }, fonts);
    await Bun.write(`${outDir}/color-${k}.pdf`, blob);
    check(`COLOR export ${k}`, pages === 1 && blob.size > 10000, `pages=${pages} bytes=${blob.size}`);
  }
}

// ---------- توسعة كل الصفوف 1–12: معرفة وتوليد وتصدير ----------
const metaFor = (st: Settings, g: ReturnType<typeof generate>): [string, string][] =>
  g.doc.rtl
    ? [["إعداد الطالب", st.student || "—"], ["الصف والشعبة", st.classSection || "—"],
       ["المادة", `${g.doc.subjectName} — الصف ${g.doc.grade}، الفصل الأول`]]
    : [["Student", st.student || "—"], ["Class", st.classSection || "—"],
       ["Subject", `English — Grade ${g.doc.grade}, Semester 1`]];
const predictFor = (st: Settings, g: ReturnType<typeof generate>) =>
  predictLayout(g.doc.sections, g.doc.conclusion, g.doc.references, {
    rtl: g.doc.rtl, pages: st.pages, docType: st.docType, title: g.doc.title,
    topic: g.doc.topic, caption: g.doc.figureCaption, cover: st.cover, metaRows: metaFor(st, g),
  });

{
  check("KB-ALL stats", KNOWLEDGE_STATS.files === 110 && KNOWLEDGE_STATS.lessons === 566
    && KNOWLEDGE_STATS.concepts === 3691 && KNOWLEDGE_STATS.facts === 8523
    && KNOWLEDGE_STATS.sourceChecked === 59 && KNOWLEDGE_STATS.draft === 3632
    && KNOWLEDGE_STATS.approved === 0 && KNOWLEDGE_STATS.suspended === 12,
    JSON.stringify({ ...KNOWLEDGE_STATS, perGrade: undefined }));
  const expectedPerGrade: Record<number, [number, number, number, number]> = {
    1: [8, 33, 218, 346], 2: [8, 33, 234, 413], 3: [8, 33, 231, 447],
    4: [8, 33, 237, 466], 5: [8, 33, 228, 484], 6: [9, 46, 259, 588],
    7: [9, 45, 268, 664], 8: [9, 47, 279, 684], 9: [9, 44, 300, 707],
    10: [12, 52, 383, 842], 11: [12, 61, 456, 957], 12: [10, 106, 598, 1925],
  };
  for (let grade = 1; grade <= 12; grade++) {
    const subs = subjectsForGrade(grade);
    const e = expectedPerGrade[grade]!;
    check(`KB-ALL grade ${grade} counts`, subs.length === e[0]
      && subs.reduce((n, x) => n + x.lessons.length, 0) === e[1]
      && subs.reduce((n, x) => n + x.conceptsCount, 0) === e[2]
      && subs.reduce((n, x) => n + x.factsCount, 0) === e[3],
      `${subs.length} مواد: ${subs.map((x) => x.id).join(",")}`);
  }
  check("KB-ALL pending arts declared",
    (PENDING_SUBJECTS[11] ?? []).length === 6 && (PENDING_SUBJECTS[12] ?? []).length === 7
    && (PENDING_SUBJECTS[12] ?? []).some((x) => x.id === "french")
    && !findSubject(12, "french") && !findSubject(11, "geography"));
  check("KB-ALL every concept has facts", KNOWLEDGE.every((sub) => sub.lessons.length >= 3
    && sub.lessons.every((l) => l.concepts.length >= 2
      && l.concepts.every((c) => c.facts.length >= 1 && c.title.length > 0))));
  check("KB-ALL only biology12 source_checked",
    KNOWLEDGE.filter((x) => x.reviewStatus === "source_checked").length === 1
    && findSubject(12, "biology")?.reviewStatus === "source_checked");
  const examplesOf = (id: string) => findSubject(12, id)?.lessons
    .reduce((n, l) => n + l.concepts.reduce((m, c) => m + (c.examples?.length ?? 0), 0), 0) ?? 0;
  check("KB12 examples counts", examplesOf("biology") >= 59 && examplesOf("maths") === 125
    && examplesOf("arabic") === 52 && examplesOf("english") === 60
    && examplesOf("chemistry") === 13 && examplesOf("physics") === 11,
    `bio=${examplesOf("biology")} chem=${examplesOf("chemistry")} phys=${examplesOf("physics")}`);
}

// عينة توليد وتصدير من كل صف 1–12 (تقرير) + مشروع وبحث لابتدائي ومتوسط وثانوي
const gradeSamples: [number, string, number][] = [
  [1, "science", 2], [2, "arabic", 2], [3, "english", 2], [4, "maths", 2],
  [5, "islamic", 2], [6, "science", 3], [7, "kuwait", 2], [8, "english", 2],
  [9, "maths", 2], [10, "biology", 3], [11, "geology", 2], [12, "chemistry", 3],
];
for (const [grade, subject, pages] of gradeSamples) {
  const sub = findSubject(grade, subject)!;
  const st = { ...DEFAULT_SETTINGS, grade, subject, lessonId: sub.lessons[0]?.code ?? "1",
    pages, track: sub.track === "science" ? "علمي" : "مشترك",
    student: "طالب تجريبي طويل الاسم جداً للاختبار", classSection: `${grade}/1` };
  const { g, pages: pdfPages } = await exportBoth(`grade${grade}-${subject}-report-${pages}`, st);
  const pred = predictFor(st, g);
  check(`GRADE ${grade} ${subject} report p${pages}`,
    pdfPages === pages && g.coverage === "covered" && g.doc.grade === grade
    && g.doc.subjectId === subject && g.doc.rtl === (subject !== "english")
    && g.doc.conclusion.length > 20 && g.doc.references.length >= 2,
    `pdf=${pdfPages} words=${g.doc.words} fillLast=${Math.round(pred.fillLast * 100)}% topic=${g.doc.topic}`);
}
for (const [grade, subject, docType, pages] of [
  [1, "arabic", "project", 1], [4, "science", "research", 2],
  [6, "maths", "project", 2], [8, "science", "research", 3],
  [10, "physics", "project", 2], [11, "chemistry", "research", 3],
  [12, "maths", "research", 5], [2, "english", "project", 1],
] as [number, string, DocType, number][]) {
  const sub = findSubject(grade, subject)!;
  const st = { ...DEFAULT_SETTINGS, grade, subject, lessonId: sub.lessons[0]?.code ?? "1",
    docType, pages, track: sub.track === "science" ? "علمي" : "مشترك",
    student: "طالبة تجريبية", classSection: `${grade}/2` };
  const { g, pages: pdfPages } = await exportBoth(`grade${grade}-${subject}-${docType}-${pages}`, st);
  check(`GRADE ${grade} ${subject} ${docType} p${pages}`,
    pdfPages === pages && g.coverage === "covered" && g.doc.grade === grade
    && (docType !== "project" || g.doc.sections.some((sec) => sec.tag === "steps"))
    && (docType !== "research" || g.doc.sections.some((sec) => sec.tag === "method")),
    `pdf=${pdfPages} words=${g.doc.words} sections=${g.doc.sections.length}`);
}
// لغة ابتدائي مبسطة + إنجليزية ابتدائي LTR كاملة
{
  const g = generate({ ...DEFAULT_SETTINGS, grade: 1, subject: "arabic", lessonId: "1", pages: 2, track: "مشترك" });
  check("PRIMARY simplified language", g.doc.sections[0]?.heading.includes("مقدمة قصيرة")
    && g.doc.sections.some((sec) => sec.heading.startsWith("نتعلم"))
    && (g.doc.conclusion.includes("أبطال") || g.doc.conclusion.includes("راجعنا")),
    g.doc.sections.map((sec) => sec.heading).join(" | ").slice(0, 140));
  const en = generate({ ...DEFAULT_SETTINGS, grade: 3, subject: "english", lessonId: "1", pages: 2, track: "مشترك" });
  check("PRIMARY english LTR", !en.doc.rtl && en.doc.title === "English Report"
    && en.doc.topic === "All About Kuwait"
    && en.doc.sections.every((sec) => !/[؀-ۿ]/.test(sec.heading)),
    `${en.doc.topic} | ${en.doc.sections.map((sec) => sec.heading).join(" | ").slice(0, 120)}`);
  const en12 = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "english", lessonId: "1-1", pages: 2, track: "مشترك" });
  check("SECONDARY english LTR", !en12.doc.rtl && en12.doc.grade === 12
    && en12.doc.reviewStatus.includes("Draft"));
}

// كل مادة من الـ110: تقرير صفحتين + مشروع صفحة + بحث 3 صفحات بعدد مضبوط
for (const sub of KNOWLEDGE) {
  let ok = 0;
  for (const [docType, pages] of [["report", 2], ["project", 1], ["research", 3]] as [DocType, number][]) {
    const st = { ...DEFAULT_SETTINGS, grade: sub.grade, subject: sub.id,
      lessonId: sub.lessons[0]?.code ?? "1", docType, pages,
      track: sub.track === "science" ? "علمي" : "مشترك" };
    const g = generate(st);
    const pred = predictFor(st, g);
    if (g.coverage === "covered" && g.doc.grade === sub.grade && pred.pages === pages
      && g.doc.sections.every((sec) => sec.paras.every((pp) => pp.text.trim().length > 0))) ok++;
    else results.push(`  subject-detail ${sub.grade}/${sub.id} ${docType} p${pages} pred=${pred.pages} fill=${Math.round(pred.fillLast * 100)}% cov=${g.coverage}`);
  }
  check(`SUBJECT ${sub.grade}/${sub.id} generates`, ok === 3, `${ok}/3`);
}

// مصفوفة أنواع × صفحات 1/2/3/5/10 لمواد الثاني عشر الست الأصلية + عينات مراحل
const matrixSubjects: [number, string][] = [
  [12, "biology"], [12, "chemistry"], [12, "physics"], [12, "maths"], [12, "arabic"], [12, "english"],
  [6, "science"], [10, "maths"],
];
for (const [grade, subjectId] of matrixSubjects) {
  const sub = findSubject(grade, subjectId)!;
  for (const docType of ["report", "project", "research"] as DocType[]) {
    for (const pages of [1, 2, 3, 5, 10]) {
      const st = { ...DEFAULT_SETTINGS, grade, subject: subjectId,
        lessonId: sub.lessons[0]?.code ?? "1", docType, pages,
        track: sub.track === "science" ? "علمي" : "مشترك",
        student: "طالب تجريبي طويل الاسم جداً للاختبار", classSection: `${grade}/1` };
      const { g, pages: pdfPages } = await exportBoth(`${subjectId}${grade}-${docType}-${pages}`, st);
      const pred = predictFor(st, g);
      const avgFill = ((pages - 1) + pred.fillLast) / pages;
      check(`MATRIX ${grade}/${subjectId} ${docType} p${pages}`, pdfPages === pages
        && g.coverage === "covered" && g.doc.subjectId === subjectId && g.doc.grade === grade
        && g.doc.rtl === (subjectId !== "english"),
        `pdf=${pdfPages} words=${g.doc.words} fillLast=${Math.round(pred.fillLast * 100)}% avgFill=${Math.round(avgFill * 100)}%`);
      check(`FILL ${grade}/${subjectId} ${docType} p${pages}`, pred.pages === pages
        && pred.fillLast >= (pages === 1 ? 0.7 : 0.3) && avgFill >= 0.72 && avgFill <= 0.99,
        `fillLast=${Math.round(pred.fillLast * 100)}% avg=${Math.round(avgFill * 100)}%`);
    }
  }
  const coverSt = { ...DEFAULT_SETTINGS, grade, subject: subjectId,
    lessonId: sub.lessons[0]?.code ?? "1", pages: 2, cover: true,
    track: sub.track === "science" ? "علمي" : "مشترك", student: "طالبة تجريبية", classSection: `${grade}/2` };
  const { pages: coverPdf } = await exportBoth(`${subjectId}${grade}-report-2-cover`, coverSt);
  check(`MATRIX ${grade}/${subjectId} cover`, coverPdf === 3, `pdf=${coverPdf}`);
}

// مطابقة موضوع حر عبر كل الصفوف وخارج التغطية
{
  const cases: [string, string, number, string, number][] = [
    // [الموضوع, المادة المفضلة, الصف المفضل, المادة المتوقعة, الصف المتوقع]
    ["النهايات", "biology", 12, "maths", 12],
    ["الاتزان الكيميائي", "chemistry", 12, "chemistry", 12],
    ["الشغل والطاقة", "physics", 12, "physics", 12],
    ["سورة الروم", "arabic", 12, "arabic", 12],
    ["الخلية العصبية", "biology", 12, "biology", 12],
    ["linking words", "english", 12, "english", 12],
    ["قاعدة السلسلة", "maths", 12, "maths", 12],
    ["خواص الغازات", "chemistry", 12, "chemistry", 12],
    ["كمية الحركة والدفع", "physics", 12, "physics", 12],
    ["الصورة البيانية", "arabic", 12, "arabic", 12],
    ["الجهاز المناعي", "biology", 12, "biology", 12],
    ["حرف الألف", "arabic", 1, "arabic", 1],
    ["القياس", "science", 6, "science", 6],
    ["أبراج الكويت", "watani", 4, "watani", 4],
    ["الدستور وحقوق الإنسان", "constitution", 12, "constitution", 12],
    ["الجهاز الهضمي", "science", 4, "science", 4],
  ];
  for (const [q, prefSubj, prefGrade, subj, grade] of cases) {
    const m = matchFreeTopic(q, prefSubj, prefGrade);
    check(`MATCH ${q}`, m?.subjectId === subj && m?.grade === grade, JSON.stringify(m));
  }
  check("MATCH template water", matchFreeTopic("ترشيد الماء", "biology", 12)?.subjectId === "template");
  check("MATCH out strings", matchFreeTopic("نظرية الأوتار الفائقة", "physics", 12) === null);
  check("MATCH out history", matchFreeTopic("تاريخ روما القديمة", "arabic", 12) === null);
  const g = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "biology", freeTopic: "النهايات" });
  check("MATCH generate switches subject", g.doc.subjectId === "maths" && g.doc.grade === 12
    && g.coverage === "covered" && g.note.includes("طُوبق"), `${g.doc.subjectId} ${g.doc.lessonCode}`);
  const cross = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "arabic", freeTopic: "حرف الألف" });
  check("MATCH cross-grade noted", cross.doc.grade === 1 && cross.note.includes("الصف الأول"),
    `${cross.doc.grade}/${cross.doc.subjectId} ${cross.note.slice(0, 80)}`);
  const sk = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "chemistry", freeTopic: "نظرية الأوتار الفائقة" });
  check("MATCH skeleton honest", sk.coverage === "skeleton" && sk.unapplied.length > 0
    && sk.doc.sourceLabel.includes("خارج التغطية"));
  const pending = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "french", lessonId: "1" });
  check("PENDING french12 skeleton", pending.coverage === "skeleton"
    && pending.unapplied.join(" ").includes("قيد الإعداد"));
  const pending11 = generate({ ...DEFAULT_SETTINGS, grade: 11, subject: "geography", lessonId: "1" });
  check("PENDING geography11 skeleton", pending11.coverage === "skeleton"
    && pending11.unapplied.join(" ").includes("قيد الإعداد"));
}

// المعلّق/الإثرائي وحالة المراجعة بصدق
{
  const g = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "maths", lessonId: "4-3", pages: 2 });
  check("SUSPENDED maths 4-3 marked", g.doc.sections.some((sec) => sec.heading.includes("معلّق"))
    && g.note.includes("معلّقة") && g.doc.references.join(" ").includes("لا تُقدَّم كداخلة في الاختبار"),
    g.doc.sections.map((sec) => sec.heading).join(" | ").slice(0, 160));
  const bio = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "biology", lessonId: "2-1", pages: 2 });
  check("SUSPENDED biology 2-1 note", bio.note.includes("معلّق") && bio.doc.reviewStatus.includes("source_checked")
    && bio.doc.reviewStatus.includes("verified=false"));
  const chem = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "chemistry", lessonId: "1-1", pages: 2 });
  check("STATUS chem12 draft honest", chem.doc.reviewStatus.includes("draft")
    && chem.doc.references.join(" ").includes("لا اعتماد رسمي"));
  const sci6 = generate({ ...DEFAULT_SETTINGS, grade: 6, subject: "science", lessonId: "1", pages: 2, track: "مشترك" });
  check("STATUS science6 draft honest", sci6.doc.reviewStatus.includes("draft")
    && sci6.doc.sourceLabel.includes("السادس"));
  const en = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "english", lessonId: "1-1", pages: 2 });
  check("STATUS english12 draft LTR", !en.doc.rtl && en.doc.reviewStatus.includes("Draft")
    && en.doc.sections.some((sec) => sec.tag === "examples"));
}

// فصل ثانٍ وأسلوب مختصر وصياغة أخرى
{
  const sem2 = generate({ ...DEFAULT_SETTINGS, grade: 6, subject: "science", semester: 2 });
  check("SEM2 skeleton honest", sem2.coverage === "skeleton" && sem2.unapplied.join(" ").includes("الفصل الثاني"));
  const tpl2 = generate({ ...DEFAULT_SETTINGS, templateId: "tpl-water", semester: 2, pages: 2 });
  check("SEM2 template allowed", tpl2.coverage === "template");
  const grade10 = generate({ ...DEFAULT_SETTINGS, grade: 10, subject: "physics", lessonId: "1", pages: 2, track: "مشترك" });
  check("GRADE10 physics covered", grade10.coverage === "covered" && grade10.doc.grade === 10);
  const summary = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "maths", style: "summary", pages: 2 });
  const detailed = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "maths", style: "detailed", pages: 2 });
  check("STYLE summary differs", summary.doc.sections[1]?.paras[0]?.text !== detailed.doc.sections[1]?.paras[0]?.text
    || summary.doc.words !== detailed.doc.words, `sum=${summary.doc.words} det=${detailed.doc.words}`);
  const v0 = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "chemistry", variant: 0, pages: 2 });
  const v1 = generate({ ...DEFAULT_SETTINGS, grade: 12, subject: "chemistry", variant: 1, pages: 2 });
  check("VARIANT chem differs", v0.doc.sections[0]?.paras[0]?.text !== v1.doc.sections[0]?.paras[0]?.text);
}
// خصوصية وأمان في الصفوف الجديدة
{
  const a = generate({ ...DEFAULT_SETTINGS, grade: 3, subject: "science", lessonId: "1",
    student: "اسم سري فريد XYZ", classSection: "99/9", track: "مشترك" });
  check("PRIVACY grade3 name not in doc", !JSON.stringify(a.doc).includes("اسم سري فريد")
    && !JSON.stringify(a.doc).includes("99/9"));
  const evil = `<script>alert(1)</script>`;
  const g = generate({ ...DEFAULT_SETTINGS, grade: 5, subject: "arabic", freeTopic: evil, teacher: evil, track: "مشترك" });
  check("XSS grade5 topic skeleton/text", g.coverage === "skeleton" || !g.doc.topic.includes("<script>"));
  const t = generate({ ...DEFAULT_SETTINGS, grade: 7, subject: "science", lessonId: "1",
    teacher: "أضف جدول مقارنة وأمثلة", pages: 2, track: "مشترك" });
  check("TEACHER science7 applied", t.applied.length >= 1 && !JSON.stringify(t.doc.sections).includes("أضف جدول مقارنة"),
    t.applied.join("،"));
}

console.log(results.join("\n"));
console.log(`\nTOTAL pass=${pass} fail=${fail} out=${outDir}`);
if (fail) process.exit(1);
