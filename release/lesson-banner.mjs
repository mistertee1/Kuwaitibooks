import { glyph } from "./catalog-icons.mjs";
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const number = (n) => n.toLocaleString("ar-EG");
export const art = `<span class="lesson-art" aria-hidden="true"><i class="lesson-orbit"></i><i class="lesson-screen"></i><i class="lesson-play"></i><i class="lesson-line"></i><i class="lesson-spark">✦</i></span>`;
export function lessonBanners(items) {
  if (!items.length) return "";
  return `<section id="featured-lessons" class="lessons" aria-label="دروس الفيديو" data-nosnippet>
 ${items
   .map(
     (
       row,
       i,
     ) => `<a class="lesson-card" data-video="${row.video}" data-impressions="${row.impressions}" data-taps="${row.clicks}" href="${row.link}" target="_blank" rel="noopener noreferrer external" data-google-vignette="false"${i ? " hidden" : ""}>
 <span class="lesson-content"><span class="lesson-label">${esc(row.label || "درس فيديو")}</span><strong dir="auto">${esc(row.title)}</strong>
 <span class="lesson-cta">شاهد على يوتيوب ${glyph("arrow-left")}</span></span>${art}</a>`,
   )
   .join("")}
 <div class="lesson-foot"><div class="lesson-counts" title="تفاعل الطلاب مع البانر داخل كويتي بوكس">
 <span>${glyph("eye")}مرات الظهور <b data-views>${number(items[0].impressions)}</b></span>
 <span>${glyph("mouse-pointer-click")}النقرات <b data-clicks>${number(items[0].clicks)}</b></span></div>
 ${items.length > 1 ? `<div class="lesson-arrows"><button type="button" aria-label="الدرس السابق" data-step="-1">${glyph("chevron-right")}</button><span aria-live="polite" id="lesson-position">١ من ${number(items.length)}</span><button type="button" aria-label="الدرس التالي" data-step="1">${glyph("chevron-left")}</button></div>` : ""}</div>
 </section>`;
}
