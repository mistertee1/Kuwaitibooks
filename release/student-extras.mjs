import { sections, subjects } from "../src/lib/study-sections.ts";
import { observeVisit } from "./search-visit.mjs";
try { observeVisit(window); } catch {}
const $=(s)=>document.getElementById(s);
function read(key, fallback) {try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function save(key, value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
const pathOK=(s)=>typeof s==="string"&&(/^\/study\/[a-z0-9-]+\/\d{1,2}\/[a-z-]+\/[a-z-]+\/[a-z0-9-]+\/$/.test(s));
const key="kb:production-favorites";
let favorites=new Set(read(key,[]).filter(pathOK));
for(const b of document.querySelectorAll("[data-save-path]")){
  const path=b.dataset.savePath;
  if(!pathOK(path))continue;
  const paint=()=>{const yes=favorites.has(path);(b.querySelector("[data-save-label]")||b).textContent=yes?"إزالة من المفضلة":"أضف للمفضلة";b.setAttribute("aria-pressed",String(yes));};
  paint();
  b.addEventListener("click",()=>{const next=new Set(favorites);if(next.has(path))next.delete(path);else next.add(path);if(save(key,[...next])){favorites=next;paint();if(location.pathname==="/favorites/")b.closest(".book-card")?.toggleAttribute("hidden",!favorites.has(path));}});
}
if(location.pathname==="/favorites/"){
  let count=0;
  for(const card of document.querySelectorAll("[data-favorite-card]")){card.hidden=!favorites.has(card.dataset.favoriteCard);if(!card.hidden)count++;}
  const status=$("favorite-status");if(status)status.textContent=count?"المذكرات التي حفظتها على هذا الجهاز":"ما حفظت أي ملف بعد.";
  const notes=$("favorite-notes");
  if(notes)for(const path of favorites){
    const [, ,key,grade,track,subject,variant]=path.split("/");
    const category=sections.find(([k])=>k===key);
    if(!category||!Object.hasOwn(subjects,subject))continue;
    const a=document.createElement("a");
    a.className="action";
    a.href=path;
    a.setAttribute("data-google-vignette","false");
    const icon=document.querySelector('header nav a[href="/study/"] .glyph');
    if(icon)a.append(icon.cloneNode(true));
    const model=variant.startsWith("1-")?"النموذج الأول":variant.startsWith("2-")?"النموذج الثاني":"";
    const label=variant.endsWith("unsolved")?"دون حل":variant.endsWith("solved")?"مع الحل":"";
    const course=track==="literary"?"أدبي":track==="science"?"علمي":"";
    a.append([category[1],subjects[subject],"الصف "+Number(grade).toLocaleString("ar-EG"),course,model,label].filter(Boolean).join(" · "));
    notes.append(a);
    count++;
  }
  if(status&&count)status.textContent="المذكرات التي حفظتها على هذا الجهاز";
}
const recent=$("resume");
const last=read("kb:production-last",null);
if(recent&&last&&pathOK(last.path)&&typeof last.title==="string"&&Number.isInteger(last.page)&&last.page>0){
  $("resume-title").textContent=last.title;$("resume-page").textContent="الصفحة "+last.page;$("resume-link").href=last.path;recent.hidden=false;
  $("resume-hide").onclick=()=>{try{localStorage.removeItem("kb:production-last");}catch{}recent.hidden=true;};
}
const reset=$("clear-device");
if(reset)reset.onclick=()=>{if(!confirm("مسح المفضلة وآخر قراءة من هذا الجهاز؟"))return;try{for(const k of Object.keys(localStorage))if(k.startsWith("kb:production-")||k.startsWith("kb:read:"))localStorage.removeItem(k);reset.textContent="تم المسح";}catch{reset.textContent="تعذر المسح";}};
