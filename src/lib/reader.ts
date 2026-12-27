import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import workerURL from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { el, send, store, searchable } from "./local";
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
    ])
      el<HTMLButtonElement>(selector).disabled = !ok;
  };
  ready(false);
  let pending: ReturnType<typeof getDocument> | undefined;
  let resizeTimer = 0;
  const resize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (active === session) void draw(num);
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
    doc = undefined;
    canvas.width = 0;
    zoom = 1;
    el("open").focus();
  }
  el("close").onclick = close;
  retry.onclick = () => {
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
  async function draw(n: number) {
    if (!doc || session !== active) return;
    const seq = ++sequence;
    searchRequest++;
    rendering?.cancel();
    num = Math.min(doc.numPages, Math.max(1, Math.round(n) || 1));
    resetText();
    reader.setAttribute("aria-busy", "true");
    field.value = String(num);
    el<HTMLButtonElement>("prior").disabled = num === 1;
    el<HTMLButtonElement>("after").disabled = num === doc.numPages;
    try {
      const page = await doc.getPage(num);
      if (sequence !== seq) return;
      const width =
        Math.min(920, canvas.parentElement!.clientWidth - 12) * zoom;
      const view = page.getViewport({
        scale: width / page.getViewport({ scale: 1 }).width,
      });
      const ratio = Math.min(
        2,
        devicePixelRatio,
        Math.sqrt(8000000 / (view.width * view.height)),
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
      canvas.width = buffer.width;
      canvas.height = buffer.height;
      canvas.style.width = view.width + "px";
      canvas.style.maxWidth = zoom * 100 + "%";
      canvas.style.height = "auto";
      canvas.getContext("2d")!.drawImage(buffer, 0, 0);
      canvas.setAttribute("aria-label", "صفحة " + num);
      canvas.parentElement!.scrollTo(0, 0);
      if (!started) {
        started = true;
        void event("preview_started");
      }
      store(key, String(num));
      el("report").querySelector("input")!.value = String(num);
      status.textContent = "صفحة " + num + " من " + doc.numPages;
      reader.removeAttribute("aria-busy");
      retry.hidden = true;
      const txt = await extracted(page).catch(() => null);
      if (seq !== sequence || !txt) return;
      const text = txt.extra || txt.native;
      if (text) {
        find.hidden = false;
        pageText.textContent = text;
        alternative.hidden = false;
      }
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
      rangeChunkSize: 262144,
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
    window.addEventListener("resize", resize);
    field.max = String(doc.numPages);
    el("total").textContent = "من " + doc.numPages;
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
  field.onchange = () => draw(Number(field.value));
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
  find.onsubmit = async (e) => {
    e.preventDefault();
    const q = searchable(find.querySelector("input")!.value);
    const request = ++searchRequest;
    const current = () => active === session && request === searchRequest;
    if (!doc) return;
    if (!q) {
      status.textContent = "صفحة " + num + " من " + doc.numPages;
      return;
    }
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
    }
  };
}
