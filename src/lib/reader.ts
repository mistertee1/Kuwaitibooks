import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import workerURL from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { el, send, store, searchable } from "./local";
import { ContinuousPages } from "./continuous-pages";
GlobalWorkerOptions.workerSrc = workerURL;
const reader = el("reader"),
  status = el("reader-status"),
  canvas = el<HTMLCanvasElement>("canvas"),
  field = el<HTMLInputElement>("page");
const find = el<HTMLFormElement>("find"),
  strip = el("strip"),
  retry = el("retry");
let doc: PDFDocumentProxy | undefined,
  zoom = 1,
  sequence = 0,
  session = 0;
export async function open(
  id: string,
  version: number,
  last: string,
  transcript: string[] = [],
) {
  if (!reader.hidden) return;
  const key = id + ":" + version,
    active = ++session;
  const alternative = el<HTMLDetailsElement>("transcript");
  const pageText = alternative.querySelector("div")!;
  const thumbs = el("thumbs");
  const jump = el<HTMLFormElement>("jump");
  const progress = el<HTMLProgressElement>("reading-progress");
  const stop = el("stop-search");
  const ar = (page: number) =>
    page.toLocaleString("ar-EG", { useGrouping: false });
  progress.hidden = true;
  stop.hidden = true;
  find.querySelector("input")!.value = "";
  field.removeAttribute("aria-invalid");
  field.value = "";
  el("total").textContent = "";
  const extracted = async (
    page: Awaited<ReturnType<PDFDocumentProxy["getPage"]>>,
  ) => {
    const content = await page.getTextContent();
    const native = content.items
      .map((v) => ("str" in v ? v.str + (v.hasEOL ? "\n" : " ") : ""))
      .join("")
      .trim();
    return { native, extra: transcript[page.pageNumber - 1] || "" };
  };
  const resetText = () => {
    alternative.hidden = true;
    pageText.textContent = "";
  };
  const ready = (ok: boolean) => {
    for (const selector of [
      "minus",
      "plus",
      "after",
      "prior",
      "thumbs",
      "full",
      "page",
      "go",
    ])
      el<HTMLButtonElement>(selector).disabled = !ok;
  };
  ready(false);
  let pending: ReturnType<typeof getDocument> | undefined;
  let flow: ContinuousPages | undefined;
  let resizeTimer = 0;
  const resize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (active === session) void draw(num, false);
    }, 150);
  };
  reader.hidden = false;
  reader.setAttribute("aria-busy", "true");
  el("close").focus();
  reader.scrollIntoView();
  status.textContent = "جارٍ تحميل الكتاب…";
  retry.hidden = true;
  let num = Number(last) || 1;
  let searchRequest = 0,
    thumbRequest = 0;
  let rendering:
    | ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>
    | undefined;
  let started = false;
  const event = (event: string) =>
    send("events", { id, version, event }).catch(() => {});
  function close() {
    if (active !== session) return;
    session++;
    searchRequest++;
    thumbRequest++;
    rendering?.cancel();
    reader.onfullscreenchange = null;
    reader.onkeydown = null;
    jump.onsubmit = null;
    find.onsubmit = null;
    window.removeEventListener("resize", resize);
    clearTimeout(resizeTimer);
    sequence++;
    if (document.fullscreenElement) void document.exitFullscreen();
    reader.hidden = true;
    reader.removeAttribute("aria-busy");
    strip.hidden = true;
    find.hidden = true;
    strip.replaceChildren();
    thumbs.setAttribute("aria-expanded", "false");
    alternative.open = false;
    resetText();
    void pending?.destroy().catch(() => {});
    flow?.dispose();
    flow = undefined;
    doc = undefined;
    canvas.width = 0;
    zoom = 1;
    el("open").focus();
  }
  el("close").onclick = close;
  retry.onclick = () => {
    if (doc) {
      void draw(num);
      return;
    }
    close();
    el("open").click();
  };
  const error = () => {
    if (reader.hidden || session !== active) return;
    status.textContent = "تعذّر عرض الصفحة. جرّب مرة ثانية أو نزّل الكتاب.";
    retry.hidden = false;
    reader.removeAttribute("aria-busy");
    resetText();
    canvas.width = 0;
    void event("preview_error");
  };
  async function draw(n: number, scroll = true) {
    if (!doc || session !== active) return;
    const seq = ++sequence;
    searchRequest++;
    stop.hidden = true;
    rendering?.cancel();
    num = Math.min(doc.numPages, Math.max(1, Math.round(n) || 1));
    flow?.select(num);
    if (scroll) flow?.go(num);
    resetText();
    reader.setAttribute("aria-busy", "true");
    field.removeAttribute("aria-invalid");
    field.value = ar(num);
    el<HTMLButtonElement>("prior").disabled = num === 1;
    el<HTMLButtonElement>("after").disabled = num === doc.numPages;
    try {
      const page = await doc.getPage(num);
      if (sequence !== seq) return;
      const width =
        Math.min(920, canvas.parentElement!.clientWidth - 12) * zoom;
      flow?.configure(width, page, num);
      if (scroll) flow?.go(num);
      if (!flow?.hasPage(num)) {
        const view =
          flow?.viewport(page) ||
          page.getViewport({
            scale: width / page.getViewport({ scale: 1 }).width,
          });
        const ratio = Math.min(
          2,
          devicePixelRatio,
          Math.sqrt(4000000 / (view.width * view.height)),
        );
        const buffer = document.createElement("canvas");
        buffer.width = Math.ceil(view.width * ratio);
        buffer.height = Math.ceil(view.height * ratio);
        rendering = page.render({
          canvas: buffer,
          viewport: view,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await rendering.promise;
        if (seq !== sequence) return;
        rendering = undefined;
        flow?.paint(num, buffer, view.width, view.height);
      }
      flow?.warm();
      if (!started) {
        started = true;
        void event("preview_started");
      }
      progress.value = num;
      progress.hidden = false;
      progress.setAttribute(
        "aria-valuetext",
        ar(num) + " من " + ar(doc.numPages),
      );
      if (store(key, String(num)))
        reader.dispatchEvent(new Event("pagevisible"));
      el("report").querySelector("input")!.value = String(num);
      status.textContent = "صفحة " + num + " من " + doc.numPages;
      reader.removeAttribute("aria-busy");
      retry.hidden = true;
      void extracted(page)
        .then((txt) => {
          if (seq !== sequence || session !== active) return;
          const text = txt.extra || txt.native;
          if (text) {
            find.hidden = false;
            pageText.textContent = text;
            alternative.hidden = false;
          }
        })
        .catch(() => {});
    } catch {
      if (seq === sequence) error();
    }
  }
  try {
    pending = getDocument({
      url: "/api/v1/books/" + id + "/preview?v=" + version,
      useWasm: false,
      enableXfa: false,
      disableAutoFetch: true,
      disableStream: true,
      rangeChunkSize: 524288,
      standardFontDataUrl: "/pdf-fonts/",
      cMapUrl: "/cmaps/",
      cMapPacked: true,
    });
    const opened = await pending.promise;
    if (reader.hidden || active !== session) {
      await opened.loadingTask.destroy();
      return;
    }
    doc = opened;
    flow = new ContinuousPages(canvas, opened, (page) => {
      if (session === active) void draw(page, false);
    });
    window.addEventListener("resize", resize);
    progress.max = doc.numPages;
    el("total").textContent = "من " + ar(doc.numPages);
    await draw(num);
    if (session === active) {
      ready(true);
      el<HTMLButtonElement>("prior").disabled = num === 1;
      el<HTMLButtonElement>("after").disabled = num === opened.numPages;
    }
    if (session !== active) return;
  } catch {
    error();
    return;
  }
  field.onfocus = () => field.select();
  field.oninput = () => field.removeAttribute("aria-invalid");
  jump.onsubmit = (event) => {
    event.preventDefault();
    if (!doc) return;
    const value = searchable(field.value);
    const n = Number(value);
    if (!/^[0-9]+$/.test(value) || n < 1 || n > doc.numPages) {
      status.textContent = "أدخل رقم صفحة من ١ إلى " + ar(doc.numPages) + ".";
      field.setAttribute("aria-invalid", "true");
      field.focus();
      field.select();
      return;
    }
    void draw(n);
    canvas.parentElement!.focus({ preventScroll: true });
  };
  reader.onkeydown = (event) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.defaultPrevented ||
      event.isComposing ||
      !doc
    )
      return;
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === "Escape" && !document.fullscreenElement) {
      event.preventDefault();
      close();
      return;
    }
    // Leave horizontal panning available in an enlarged page or thumbnail strip.
    const target = event.target;
    if (
      !(target instanceof HTMLElement) ||
      target.closest("#strip,#transcript") ||
      (target === canvas.parentElement &&
        target.scrollWidth > target.clientWidth)
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = num + (event.key === "ArrowLeft" ? 1 : -1);
    if (next >= 1 && next <= doc.numPages) void draw(next);
  };
  el("prior").onclick = () => draw(num - 1);
  el("after").onclick = () => draw(num + 1);
  el("plus").onclick = () => {
    zoom = Math.min(3, zoom + 0.25);
    void draw(num);
  };
  el("minus").onclick = () => {
    zoom = Math.max(0.5, zoom - 0.25);
    void draw(num);
  };
  el("full").hidden = !document.fullscreenEnabled;
  el("full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : reader.requestFullscreen();
  reader.onfullscreenchange = () => void draw(num);
  el("thumbs").onclick = async () => {
    const request = ++thumbRequest;
    const current = () =>
      active === session && request === thumbRequest && !strip.hidden;
    strip.hidden = !strip.hidden;
    thumbs.setAttribute("aria-expanded", String(!strip.hidden));
    strip.replaceChildren();
    if (strip.hidden || !doc) return;
    const lastThumb = Math.min(doc.numPages, num + 4);
    try {
      for (let i = Math.max(1, num - 2); i <= lastThumb; i++) {
        const page = await doc.getPage(i);
        if (!current()) return;
        const c = document.createElement("canvas"),
          button = document.createElement("button");
        const view = page.getViewport({
          scale: 85 / page.getViewport({ scale: 1 }).width,
        });
        c.width = view.width;
        c.height = view.height;
        await page.render({ canvas: c, viewport: view }).promise;
        if (!current()) return;
        button.append(c, String(i));
        button.onclick = () => {
          strip.hidden = true;
          thumbs.setAttribute("aria-expanded", "false");
          thumbs.focus();
          void draw(i);
        };
        strip.append(button);
      }
    } catch {
      if (current())
        status.textContent = "تعذّر عرض بعض المصغّرات. تقدر تتابع القراءة.";
    }
  };
  const cancelSearch = () => {
    if (stop.hidden || !doc) return;
    searchRequest++;
    stop.hidden = true;
    status.textContent = "صفحة " + num + " من " + doc.numPages;
  };
  stop.onclick = () => {
    cancelSearch();
    find.querySelector("input")!.focus();
  };
  find.oninput = cancelSearch;
  find.onsubmit = async (e) => {
    e.preventDefault();
    const q = searchable(find.querySelector("input")!.value);
    const request = ++searchRequest;
    const current = () => active === session && request === searchRequest;
    if (!doc) return;
    if (!q) {
      stop.hidden = true;
      status.textContent = "صفحة " + num + " من " + doc.numPages;
      return;
    }
    stop.hidden = false;
    status.textContent = "جارٍ البحث…";
    try {
      for (let step = 1; step <= doc.numPages; step++) {
        const i = ((num + step - 1) % doc.numPages) + 1;
        const page = await doc.getPage(i);
        if (!current()) return;
        const { native, extra } = await extracted(page);
        if (!current()) return;
        if (searchable(native + " " + extra).includes(q)) {
          await draw(i);
          return;
        }
      }
      status.textContent = "ما لقينا النص في الكتاب.";
    } catch {
      if (current())
        status.textContent = "تعذّر البحث في النص. تقدر تتابع القراءة.";
    } finally {
      if (current()) stop.hidden = true;
    }
  };
}
