const $ = (s) => document.getElementById(s);
const url = $("source").href,
  canvas = $("sheet"),
  input = $("pn"),
  stage = $("book-view"),
  status = $("reader-info");
// Only successful, visible canvas frames count, including a restored page.
let notified = false;
function visibleFrame() {
  if(notified || canvas.hidden || !canvas.width || !canvas.height) return;
  const rect = canvas.getBoundingClientRect();
  if(document.visibilityState !== "visible" || rect.bottom<=0 || rect.top>=innerHeight || rect.right<=0 || rect.left>=innerWidth) return;
  notified=true;
  window.dispatchEvent(new Event("kb:page-visible"));
  observer?.disconnect();
  document.removeEventListener("visibilitychange", checkFrame);
}
function checkFrame(){if(!notified)requestAnimationFrame(()=>requestAnimationFrame(visibleFrame));}
const observer = typeof IntersectionObserver==="function" ? new IntersectionObserver(checkFrame) : null;
observer?.observe(canvas);
document.addEventListener("visibilitychange",checkFrame);
const saved = "kb:read:" + location.pathname;
const back = $("go-back");
if (location.search || location.hash)
  back.href = back.pathname + location.search + location.hash;
$("return").href = back.href;
let doc,
  number = 1,
  zoom = 1,
  rendering = false,
  pending = false;
const ar = (n) => n.toLocaleString("ar-EG", { useGrouping: false });
const failure = () => {
  status.textContent =
    "تعذّر عرض الصفحة. استخدم رابط فتح ملف PDF مباشرة أو نزّل الملف.";
};
async function draw() {
  if (!doc) return;
  if (rendering) {
    pending = true;
    return;
  }
  rendering = true;
  const at = number;
  try {
    status.textContent = "جارٍ عرض الصفحة " + ar(at) + "…";
    const page = await doc.getPage(at);
    const viewport = page.getViewport({ scale: 1 });
    const width = Math.min(1800, Math.round((stage.clientWidth - 12) * zoom));
    const scale = Math.max(1, Math.min(2, devicePixelRatio || 1));
    const full = page.getViewport({ scale: (width / viewport.width) * scale });
    const buffer = document.createElement("canvas");
    buffer.width = Math.floor(full.width);
    buffer.height = Math.floor(full.height);
    await page.render({ canvas: buffer, viewport: full }).promise;
    if (at !== number || pending) return;
    canvas.width = buffer.width;
    canvas.height = buffer.height;
    canvas.style.width = width + "px";
    canvas.style.height = "auto";
    canvas.getContext("2d").drawImage(buffer, 0, 0);
    canvas.hidden = false;
    checkFrame();
    input.disabled = false;
    input.value = String(at);
    $("prev").disabled = at === 1;
    $("next").disabled = at === doc.numPages;
    $("plus").disabled = zoom >= 2.5;
    $("minus").disabled = zoom <= 0.75;
    status.textContent = "الصفحة " + ar(at) + " من " + ar(doc.numPages);
    try {
      localStorage.setItem(saved, String(at));
      localStorage.setItem("kb:production-last", JSON.stringify({ path: location.pathname, title: document.querySelector("h1")?.textContent || document.title, page: at }));
    } catch {}
    page.cleanup();
  } catch {
    failure();
  } finally {
    rendering = false;
    if (pending) {
      pending = false;
      draw();
    }
  }
}
function move(n) {
  if (!doc) return;
  number = Math.min(doc.numPages, Math.max(1, Math.trunc(n) || number));
  draw();
}
$("prev").onclick = () => move(number - 1);
$("next").onclick = () => move(number + 1);
$("plus").onclick = () => {
  zoom = Math.min(2.5, zoom + 0.25);
  draw();
};
$("minus").onclick = () => {
  zoom = Math.max(0.75, zoom - 0.25);
  draw();
};
input.onchange = () => move(Number(input.value));
input.onkeydown = (e) => {
  if (e.key === "Enter") input.blur();
};
document.addEventListener("keydown", (e) => {
  if (e.target === input || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "ArrowLeft") move(number + 1);
  if (e.key === "ArrowRight") move(number - 1);
});
let timer;
window.addEventListener("resize", () => {
  clearTimeout(timer);
  timer = setTimeout(draw, 200);
});
try {
  const pdf = await import("/reader/pdf.min.mjs");
  pdf.GlobalWorkerOptions.workerSrc = "/reader/pdf.worker.min.mjs";
  doc = await pdf.getDocument({
    url,
    isEvalSupported: false,
    useWasm: false,
    useSystemFonts: true,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: 131072,
  }).promise;
  $("total").textContent = "من " + ar(doc.numPages);
  input.max = String(doc.numPages);
  if(document.querySelector("[data-feedback]")){
   const button=document.querySelector("[data-feedback]");
   button.onclick=async()=>{
    button.disabled=true;
    try{
     const r=await fetch("/api/v1/reports",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({path:location.pathname,page:number,reason:$("reason").value})});
     status.textContent=r.status===204?"تم استلام البلاغ":"تعذّر إرسال البلاغ. تواصل معنا عبر صفحة التواصل.";
    }catch{status.textContent="تعذّر إرسال البلاغ."}finally{button.disabled=false}
   };
  }
  try {
    number = Number(localStorage.getItem(saved)) || 1;
  } catch {}
  move(number);
} catch {
  failure();
}
