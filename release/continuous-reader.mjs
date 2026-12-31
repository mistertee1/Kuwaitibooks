const $ = (id) => document.getElementById(id);
const frame = $("pdf-frame"),
  view = $("book-view"),
  pages = $("pdf-pages"),
  input = $("pn"),
  status = $("reader-info");
const back = $("go-back"),
  saved = "kb:read:" + location.pathname;
if (location.search || location.hash)
  back.href = back.pathname + location.search + location.hash;
$("return").href = back.href;
const ar = (n) => n.toLocaleString("ar-EG", { useGrouping: false });
const digits = (s) =>
  s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const nodes = [],
  ratios = [],
  links = [],
  drawn = new Map(),
  errors = new Set();
let doc,
  current = 1,
  mode = "page",
  zoom = 1,
  pageWidth = 0,
  request = 0,
  task,
  painting = false,
  wanted = [],
  notified = false,
  marked = 0,
  highlights = [];
const failure = () => {
  status.textContent =
    "تعذّر عرض الصفحة. استخدم رابط فتح ملف PDF مباشرة أو نزّل الملف.";
};
const observer = new IntersectionObserver((entries) => {
  if (notified || document.visibilityState !== "visible") return;
  if (
    entries.some(
      (e) =>
        e.isIntersecting &&
        e.target.isConnected &&
        e.intersectionRect.height > 0 &&
        e.intersectionRect.width > 0,
    )
  ) {
    notified = true;
    observer.disconnect();
    window.dispatchEvent(new Event("kb:page-visible"));
  }
});
document.addEventListener("visibilitychange", () => {
  if (!notified && !document.hidden)
    for (const canvas of drawn.values()) {
      observer.unobserve(canvas);
      observer.observe(canvas);
    }
});
function remember() {
  if (!drawn.has(current)) return;
  try {
    localStorage.setItem(saved, String(current));
    localStorage.setItem(
      "kb:production-last",
      JSON.stringify({
        path: location.pathname,
        title: document.querySelector("h1")?.textContent || document.title,
        page: current,
      }),
    );
  } catch {}
}
function update(n) {
  links[current]?.removeAttribute("aria-current");
  drawn.get(current)?.removeAttribute("id");
  current = n;
  links[current].setAttribute("aria-current", "page");
  if (document.activeElement !== input) input.value = ar(n);
  $("prev").disabled = n === 1;
  $("next").disabled = n === doc.numPages;
  const canvas = drawn.get(n);
  if (canvas) {
    canvas.id = "sheet";
    status.textContent = "الصفحة " + ar(n) + " من " + ar(doc.numPages);
    remember();
  } else if (errors.has(n)) failure();
  else status.textContent = "جارٍ عرض الصفحة " + ar(n) + "…";
}
function evict(n) {
  const canvas = drawn.get(n);
  if (!canvas) return;
  observer.unobserve(canvas);
  drawn.delete(n);
  nodes[n].replaceChildren();
  canvas.width = canvas.height = 0;
}
function schedule() {
  if (!request) request = requestAnimationFrame(refresh);
}
function refresh() {
  request = 0;
  if (!doc || !pageWidth) return;
  // Use the top portion of the viewport even when several small pages fit.
  // Keep the last page selectable when the browser clamps scrollTop.
  const line =
    view.scrollTop + Math.min(view.clientHeight * 0.38, pageWidth * 0.5);
  let lo = 1,
    hi = doc.numPages;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (nodes[mid].offsetTop <= line) lo = mid;
    else hi = mid - 1;
  }
  if (
    view.scrollTop > 0 &&
    view.scrollTop + view.clientHeight >= view.scrollHeight - 1
  )
    lo = doc.numPages;
  if (lo !== current) update(lo);
  const near = [lo];
  for (
    let i = lo + 1;
    i <= doc.numPages &&
    nodes[i].offsetTop < view.scrollTop + view.clientHeight + 30;
    i++
  )
    near.push(i);
  for (
    let i = lo - 1;
    i >= 1 && (i === lo - 1 || nodes[i + 1].offsetTop > view.scrollTop);
    i--
  )
    near.push(i);
  if (lo < doc.numPages && !near.includes(lo + 1)) near.push(lo + 1);
  wanted = near;
  for (const n of drawn.keys()) if (!near.includes(n)) evict(n);
  if (task && !near.includes(task.n)) task.render.cancel();
  paint();
}
function mark() {
  for (const m of pages.querySelectorAll("mark")) m.remove();
  if (!marked || !drawn.has(marked)) return;
  for (const [x, y, w, h] of highlights) {
    const m = document.createElement("mark");
    Object.assign(m.style, {
      left: x + "%",
      top: y + "%",
      width: w + "%",
      height: h + "%",
    });
    nodes[marked].append(m);
  }
}
async function paint() {
  if (painting) return;
  painting = true;
  try {
    for (;;) {
      const n = wanted.find((i) => !drawn.has(i) && !errors.has(i));
      if (!n) break;
      let p;
      try {
        p = await doc.getPage(n);
        if (!wanted.includes(n)) continue;
        const v = p.getViewport({ scale: 1 });
        const ratio = v.height / v.width;
        if (ratios[n] !== ratio) {
          const before = nodes[current].offsetTop;
          ratios[n] = ratio;
          nodes[n].style.height = Math.round(pageWidth * ratio) + "px";
          view.scrollTop += nodes[current].offsetTop - before;
          schedule();
        }
        const width = pageWidth;
        const pixels = Math.min(
          width * Math.min(devicePixelRatio || 1, 2),
          Math.sqrt(4200000 / ratio),
          4096 / ratio,
          4096,
        );
        const viewport = p.getViewport({ scale: pixels / v.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute("aria-label", "صفحة " + ar(n));
        task = { n, render: p.render({ canvas, viewport }) };
        await task.render.promise;
        if (pageWidth !== width || !wanted.includes(n)) continue;
        drawn.set(n, canvas);
        nodes[n].replaceChildren(canvas);
        if (!notified) observer.observe(canvas);
        if (n === current) update(n);
        if (n === marked) mark();
      } catch (e) {
        if (e.name !== "RenderingCancelledException") {
          errors.add(n);
          nodes[n].textContent = "تعذّر عرض الصفحة " + ar(n);
          if (n === current) failure();
        }
      } finally {
        task = null;
        p?.cleanup();
      }
    }
  } finally {
    painting = false;
  }
}
function layout() {
  if (!doc || !nodes[1] || !view.clientWidth) return;
  const available = Math.max(120, view.clientWidth - 20);
  const previous = pageWidth;
  const offset =
    (view.scrollTop - nodes[current].offsetTop) /
    (nodes[current].clientHeight || 1);
  const width =
    mode === "width"
      ? available
      : mode === "page"
        ? Math.min(available, (view.clientHeight - 24) / ratios[1])
        : available * zoom;
  pageWidth = Math.round(Math.max(110, Math.min(2300, width)));
  if (previous !== pageWidth) {
    task?.render.cancel();
    for (const key of drawn.keys()) evict(key);
    pages.style.width = pageWidth + 20 + "px";
    for (let i = 1; i < nodes.length; i++) {
      nodes[i].style.width = pageWidth + "px";
      nodes[i].style.height = Math.round(pageWidth * ratios[i]) + "px";
    }
    view.scrollLeft = -(view.scrollWidth - view.clientWidth) / 2;
    view.scrollTop =
      nodes[current].offsetTop +
      (previous ? Math.max(-12, offset * nodes[current].clientHeight) : -12);
  }
  $("plus").disabled = pageWidth >= Math.min(2300, available * 3) - 1;
  // Leave enough trailing scroll for the final short page at small zoom.
  pages.style.paddingBottom =
    Math.max(12, view.clientHeight - nodes[doc.numPages].clientHeight + 12) +
    "px";
  $("minus").disabled = pageWidth <= Math.max(110, available * 0.15) + 1;
  schedule();
}
function move(n) {
  if (!doc || !nodes[1]) return;
  n = clamp(Math.trunc(n) || current, 1, doc.numPages);
  if (errors.delete(n)) nodes[n].replaceChildren();
  input.value = ar(n);
  update(n);
  view.scrollTop = nodes[n].offsetTop - 12;
  refresh();
}
$("prev").onclick = () => move(current - 1);
$("next").onclick = () => move(current + 1);
input.onchange = () => move(Number(digits(input.value)));
input.onfocus = () => input.select();
input.onkeydown = (e) => {
  if (e.key === "Enter") input.blur();
};
function adjust(delta) {
  if (!doc) return;
  mode = "custom";
  zoom = clamp(
    (pageWidth / Math.max(120, view.clientWidth - 20)) * delta,
    0.15,
    3,
  );
  $("fit").lastElementChild.textContent = ar(Math.round(zoom * 100)) + "٪";
  $("fit").value = mode;
  layout();
}
$("minus").onclick = () => adjust(1 / 1.2);
$("plus").onclick = () => adjust(1.2);
$("fit").onchange = (e) => {
  mode = e.target.value;
  if (Number(mode)) zoom = Number(mode);
  layout();
};
view.addEventListener("scroll", schedule, { passive: true });
new ResizeObserver(layout).observe(view);
function panel(id, trigger, open) {
  $(id).hidden = !open;
  $(trigger).setAttribute("aria-expanded", String(open));
  if (!open) $(trigger).focus();
}
function index(open) {
  panel("pdf-index", "index-toggle", open);
  if (open) {
    if (!$("find-bar").hidden) findPanel(false);
    links[current].focus({ preventScroll: true });
    $("pdf-index").scrollTop = Math.max(
      0,
      links[current].offsetTop - $("pdf-index").clientHeight / 2,
    );
  }
}
$("index-toggle").onclick = () => index($("pdf-index").hidden);
$("index-close").onclick = () => index(false);
function item(parent, label, n) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.onclick = () => {
    index(false);
    move(n);
    view.focus({ preventScroll: true });
  };
  parent.append(btn);
  return btn;
}
async function outline() {
  const tree = await doc.getOutline();
  const queue = [...(tree || [])];
  while (queue.length) {
    const entry = queue.shift();
    queue.unshift(...(entry.items || []));
    if (!entry.title || !entry.dest) continue;
    try {
      const dest =
        typeof entry.dest === "string"
          ? await doc.getDestination(entry.dest)
          : entry.dest;
      const n =
        1 +
        (Number.isInteger(dest[0]) ? dest[0] : await doc.getPageIndex(dest[0]));
      if (nodes[n]) item($("outline"), entry.title, n);
    } catch {}
  }
}
const expand = $("expand");
function fullLabel() {
  const full =
    document.fullscreenElement === frame ||
    frame.classList.contains("expanded");
  expand.setAttribute("aria-pressed", String(full));
  expand.title = full ? "الخروج من ملء الشاشة" : "ملء الشاشة";
  expand.setAttribute("aria-label", expand.title);
}
expand.onclick = async () => {
  try {
    if (frame.classList.contains("expanded"))
      frame.classList.remove("expanded");
    else if (document.fullscreenElement === frame)
      await document.exitFullscreen();
    else await frame.requestFullscreen();
  } catch {
    if (!document.fullscreenElement) frame.classList.add("expanded");
  }
  fullLabel();
};
document.addEventListener("fullscreenchange", fullLabel);
let epoch = 0,
  last = "";
const result = $("find-result"),
  query = $("find-input");
function clearSearch() {
  epoch++;
  marked = 0;
  highlights = [];
  last = "";
  result.textContent = "";
  mark();
}
function findPanel(open) {
  panel("find-bar", "find-toggle", open);
  if (open) {
    if (!$("pdf-index").hidden) index(false);
    query.focus();
    query.select();
  } else clearSearch();
}
$("find-toggle").onclick = () => findPanel($("find-bar").hidden);
$("find-close").onclick = () => findPanel(false);
query.oninput = clearSearch;
const normal = (s) =>
  digits(s.normalize("NFKC"))
    .toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670\s]/g, "")
    .replace(/[أإآ]/g, "ا");
async function search(step) {
  const term = normal(query.value);
  if (!term || !doc) return;
  const run = ++epoch;
  const start = current + (last === term && current === marked ? step : 0);
  let readable = false,
    skipped = false;
  for (let i = 0; i < doc.numPages; i++) {
    const n = ((start - 1 + i * step + doc.numPages) % doc.numPages) + 1;
    result.textContent = "بحث في صفحة " + ar(n) + " من " + ar(doc.numPages);
    try {
      const p = await doc.getPage(n);
      if (run !== epoch) return;
      const data = await p.getTextContent();
      if (run !== epoch) return;
      const chunks = data.items.filter((v) => v.str);
      const text = chunks.map((v) => normal(v.str));
      const content = text.join("");
      readable ||= !!content;
      const pos = content.indexOf(term);
      if (pos >= 0) {
        const v = p.getViewport({ scale: 1 });
        let offset = 0;
        marked = n;
        last = term;
        highlights = [];
        chunks.forEach((part, k) => {
          const end = offset + text[k].length;
          if (offset < pos + term.length && end > pos && text[k]) {
            const [x, y] = v.convertToViewportPoint(
              part.transform[4],
              part.transform[5],
            );
            highlights.push([
              (100 * x) / v.width,
              (100 * (y - part.height)) / v.height,
              (100 * part.width) / v.width,
              (125 * part.height) / v.height,
            ]);
          }
          offset = end;
        });
        move(n);
        mark();
        if (highlights.length)
          view.scrollTop =
            nodes[n].offsetTop +
            Math.max(
              -12,
              Math.min(
                (nodes[n].clientHeight * highlights[0][1]) / 100 -
                  view.clientHeight * 0.25,
                nodes[n].clientHeight - view.clientHeight * 0.4,
              ),
            );
        result.textContent = "تطابق في صفحة " + ar(n);
        return;
      }
      if (task?.n !== n) p.cleanup();
    } catch {
      skipped = true;
    }
    if (run !== epoch) return;
  }
  result.textContent = skipped
    ? "تعذّر فحص بعض الصفحات"
    : readable
      ? "لا توجد نتائج"
      : "لا يوجد نص قابل للبحث";
}
$("find-bar").onsubmit = (e) => {
  e.preventDefault();
  search(1);
};
$("find-prev").onclick = () => search(-1);
frame.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (!$("pdf-index").hidden) index(false);
    else if (!$("find-bar").hidden) findPanel(false);
    else if (frame.classList.contains("expanded")) expand.click();
  }
  if (e.target.matches("input,select") || e.altKey || e.ctrlKey || e.metaKey)
    return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    move(current + (e.key === "ArrowLeft" ? 1 : -1));
  }
});
try {
  const pdf = await import("/reader/pdf.min.mjs");
  pdf.GlobalWorkerOptions.workerSrc = "/reader/pdf.worker.min.mjs";
  doc = await pdf.getDocument({
    url: $("source").href,
    isEvalSupported: false,
    useWasm: false,
    useSystemFonts: true,
    disableAutoFetch: true,
    disableStream: true,
    rangeChunkSize: 131072,
  }).promise;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  for (let i = 1; i <= doc.numPages; i++) {
    const node = document.createElement("div");
    node.className = "pdf-page";
    node.setAttribute("role", "group");
    node.setAttribute("aria-label", "الصفحة " + ar(i));
    node.dataset.page = i;
    pages.append(node);
    nodes[i] = node;
    ratios[i] = first.height / first.width;
    links[i] = item($("page-list"), "صفحة " + ar(i), i);
  }
  $("total").textContent = "من " + ar(doc.numPages);
  for (const id of ["index-toggle", "find-toggle", "fit", "pn"])
    $(id).disabled = false;
  let resume = 1;
  try {
    resume = Number(localStorage.getItem(saved)) || 1;
  } catch {}
  layout();
  move(resume);
  outline().catch(() => {});
  const button = document.querySelector("[data-feedback]");
  if (button)
    button.onclick = async () => {
      button.disabled = true;
      try {
        const r = await fetch("/api/v1/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: location.pathname,
            page: current,
            reason: $("reason").value,
          }),
        });
        status.textContent =
          r.status === 204
            ? "تم استلام البلاغ"
            : "تعذّر إرسال البلاغ. تواصل معنا عبر صفحة التواصل.";
      } catch {
        status.textContent = "تعذّر إرسال البلاغ.";
      } finally {
        button.disabled = false;
      }
    };
} catch {
  failure();
}
