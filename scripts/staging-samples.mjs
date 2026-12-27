// Generates original test material only, never pulls or uploads any student book.
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { openSync } from "fontkit";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const font = openSync(
  "node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff2",
);
const green = rgb(0.03, 0.4, 0.35),
  ink = rgb(0.08, 0.18, 0.21),
  mint = rgb(0.89, 0.96, 0.93),
  white = rgb(1, 1, 1);
const samples = [
  [
    5,
    "common",
    "math",
    "الرياضيات",
    "Math",
    "محيط المربع",
    "ما محيط مربع طول ضلعه خمسة سنتيمترات؟",
    "4 x 5 = 20 cm",
    "نجمع أطوال الأضلاع الأربعة المتساوية",
  ],
  [
    9,
    "common",
    "science",
    "العلوم",
    "Science",
    "حالات الماء",
    "ماذا يحدث للجليد عندما ينصهر؟",
    "Ice   >   Water",
    "يتحول الماء من الحالة الصلبة إلى الحالة السائلة",
  ],
  [
    12,
    "science",
    "physics",
    "الفيزياء",
    "Physics",
    "السرعة المتوسطة",
    "قطع عداء مئة متر في عشرين ثانية، ما سرعته المتوسطة؟",
    "100 m / 20 s = 5 m/s",
    "نقسم المسافة الكلية على الزمن الكلي",
  ],
  [
    12,
    "literary",
    "math",
    "الرياضيات",
    "Mathematics",
    "المتوسط الحسابي",
    "ما متوسط الأعداد اثنين وأربعة وستة؟",
    "(2 + 4 + 6) / 3 = 4",
    "نجمع الأعداد ثم نقسم المجموع على عددها",
  ],
];
const out = ".private/stage/";
mkdirSync(out, { recursive: true });
const list = [];
for (const [
  grade,
  track,
  subject,
  title,
  en,
  concept,
  q,
  solution,
  reason,
] of samples) {
  const doc = await PDFDocument.create();
  const english = await doc.embedFont(StandardFonts.HelveticaBold);
  const id = "demo-g" + grade + "-s1-" + track + "-" + subject + "-sample-e1";
  const key =
    "published/2026-2027/sem-1/grade-" +
    grade +
    "/" +
    track +
    "/" +
    subject +
    "/e1/v1.pdf";
  doc.setCreationDate(new Date("2026-12-27T00:00:00Z"));
  doc.setModificationDate(new Date("2026-12-27T00:00:00Z"));
  doc.setTitle("Kuwaiti Books - " + en + " - Staging sample");
  for (let i = 0; i < 3; i++) {
    const page = doc.addPage([560, 740]);
    function line(value, y, size, color = ink) {
      const { glyphs, positions } = font.layout(value);
      const width = positions.reduce((s, g) => s + g.xAdvance, 0);
      const scale = Math.min(size / font.unitsPerEm, 480 / width);
      let x = 520 - width * scale;
      glyphs.forEach((glyph, k) => {
        const pos = positions[k];
        if (glyph.path.commands.length)
          page.drawSvgPath(glyph.path.scale(1, -1).toSVG(), {
            x: x + pos.xOffset * scale,
            y: y + pos.yOffset * scale,
            scale,
            color,
          });
        x += pos.xAdvance * scale;
      });
    }
    page.drawRectangle({ x: 0, y: 646, width: 560, height: 94, color: green });
    line("كويتي بوكس", 686, 28, white);
    page.drawText(en + "   /   " + grade, {
      x: 32,
      y: 684,
      size: 16,
      font: english,
      color: white,
    });
    line([title, "جرّب بنفسك", "راجع الإجابة"][i], 552, 40, green);
    line(concept, 496, 25);
    page.drawRectangle({ x: 28, y: 280, width: 504, height: 157, color: mint });
    if (i === 0) {
      line("عينة لاختبار قارئ الكتب", 382, 25);
      line("انتقل للصفحة التالية لقراءة السؤال", 335, 20);
    }
    if (i === 1) {
      line(q, 362, 20);
      line("تجد الإجابة في الصفحة التالية", 202, 20, green);
    }
    if (i === 2) {
      page.drawText(solution, {
        x: 51,
        y: 365,
        size: 26,
        font: english,
        color: green,
      });
      line(reason, 311, 20);
    }
    line("مادة تجريبية من إعداد المنصة، وليست كتاب المنهج", 66, 15, green);
    page.drawText(String(i + 1) + " / 3", {
      x: 34,
      y: 66,
      size: 13,
      font: english,
      color: ink,
    });
  }
  const data = await doc.save();
  writeFileSync(out + id + ".pdf", data);
  list.push({
    grade,
    track,
    subject,
    title,
    en,
    id,
    key,
    bytes: data.length,
    sha: createHash("sha256").update(data).digest("hex"),
  });
}
writeFileSync(out + "samples.json", JSON.stringify(list));
