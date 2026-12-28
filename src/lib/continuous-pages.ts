import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

// Keep lightweight page slots for the whole document, but only rasterize
// pages around the current viewport. A long PDF must not allocate a canvas
// for every page at full resolution.
export class ContinuousPages {
  private slots: HTMLDivElement[] = [];
  private width = 0;
  private height = 0;
  private aspect = 0;
  private timer = 0;
  private anchor = -1;
  private current = 1;
  private generation = 0;
  private disposed = false;
  private warming = false;
  private rendered = new Set<number>();
  private requested = false;
  private task?: ReturnType<PDFPageProxy["render"]>;
  private paper: HTMLElement;
  private original: HTMLCanvasElement;

  constructor(
    original: HTMLCanvasElement,
    private doc: PDFDocumentProxy,
    private onPage: (page: number) => void,
  ) {
    this.original = original;
    this.paper = original.parentElement!;
    original.hidden = true;
    this.paper.classList.add("reader-flow");
    this.paper.setAttribute("aria-label", "صفحات الكتاب بالتمرير المتواصل");
    this.paper.addEventListener("scroll", this.scrolled, { passive: true });
  }

  private placeholder(slot: HTMLDivElement, page: number) {
    const label = document.createElement("span");
    label.textContent = "صفحة " + page + " · جارٍ التحميل";
    label.setAttribute("aria-hidden", "true");
    slot.replaceChildren(label);
  }

  configure(width: number, page: PDFPageProxy, active: number) {
    width = Math.max(1, Math.round(width));
    if (this.width === width) return;
    this.width = width;
    const base = page.getViewport({ scale: 1 });
    this.aspect ||= base.height / base.width;
    this.height = Math.max(1, Math.round(width * this.aspect));
    this.invalidate();
    this.rendered.clear();
    if (!this.slots.length) {
      const fragment = document.createDocumentFragment();
      for (let n = 1; n <= this.doc.numPages; n++) {
        const slot = document.createElement("div");
        slot.className = "pdf-page-slot";
        slot.dataset.page = String(n);
        this.slots.push(slot);
        fragment.append(slot);
      }
      this.paper.append(fragment);
    }
    this.slots.forEach((slot, i) => {
      const raster = slot.querySelector("canvas");
      if (raster) raster.width = raster.height = 0;
      slot.style.width = this.width + "px";
      slot.style.height = this.height + "px";
      this.placeholder(slot, i + 1);
    });
    this.go(active);
  }

  viewport(page: PDFPageProxy) {
    const base = page.getViewport({ scale: 1 });
    return page.getViewport({
      scale: Math.min(this.width / base.width, this.height / base.height),
    });
  }

  go(page: number) {
    const slot = this.slots[page - 1];
    if (!slot) return;
    clearTimeout(this.timer);
    this.paper.scrollTop = slot.offsetTop;
    this.paper.scrollLeft = 0;
    this.anchor = this.paper.scrollTop;
  }

  private scrolled = () => {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.disposed || !this.slots.length) return;
      const top = this.paper.scrollTop;
      if (Math.abs(top - this.anchor) <= 1) return;
      this.anchor = -1;
      const marker = top + Math.min(48, this.paper.clientHeight / 5);
      let lo = 0;
      let hi = this.slots.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (this.slots[mid].offsetTop <= marker) lo = mid;
        else hi = mid - 1;
      }
      const bottom = top + this.paper.clientHeight;
      if (top > 0 && bottom >= this.paper.scrollHeight - 2)
        lo = this.slots.length - 1;
      if (lo + 1 !== this.current) this.onPage(lo + 1);
    }, 35);
  };

  private invalidate() {
    this.generation++;
    this.task?.cancel();
    this.requested = false;
  }

  select(page: number) {
    this.current = page;
    this.invalidate();
    for (const n of this.rendered) {
      if (Math.abs(n - page) <= 2) continue;
      const slot = this.slots[n - 1];
      const raster = slot.querySelector("canvas");
      if (raster) raster.width = raster.height = 0;
      this.placeholder(slot, n);
      this.rendered.delete(n);
    }
  }

  hasPage(page: number) {
    return this.rendered.has(page);
  }

  paint(
    page: number,
    buffer: HTMLCanvasElement,
    width: number,
    height: number,
  ) {
    if (this.disposed) return;
    const slot = this.slots[page - 1];
    if (!slot) return;
    buffer.style.width = width + "px";
    buffer.style.height = height + "px";
    buffer.setAttribute("role", "img");
    buffer.setAttribute("aria-label", "صفحة " + page);
    slot.replaceChildren(buffer);
    this.rendered.add(page);
  }

  warm() {
    this.requested = true;
    if (!this.warming) void this.loadNearby();
  }

  private async loadNearby() {
    this.warming = true;
    try {
      while (this.requested && !this.disposed) {
        this.requested = false;
        const generation = this.generation;
        const active = this.current;
        for (const n of [active + 1, active - 1, active + 2, active - 2]) {
          if (this.disposed || generation !== this.generation) break;
          const slot = this.slots[n - 1];
          if (!slot || this.hasPage(n)) continue;
          try {
            const page = await this.doc.getPage(n);
            if (this.disposed || generation !== this.generation) break;
            const view = this.viewport(page);
            const ratio = Math.min(
              2,
              devicePixelRatio,
              Math.sqrt(4000000 / (view.width * view.height)),
            );
            const buffer = document.createElement("canvas");
            buffer.width = Math.ceil(view.width * ratio);
            buffer.height = Math.ceil(view.height * ratio);
            this.task = page.render({
              canvas: buffer,
              viewport: view,
              transform: [ratio, 0, 0, ratio, 0, 0],
            });
            await this.task.promise;
            if (this.disposed || generation !== this.generation) break;
            this.paint(n, buffer, view.width, view.height);
          } catch {
            // A failed speculative render must not break the current page.
          } finally {
            this.task = undefined;
          }
        }
      }
    } finally {
      this.warming = false;
    }
  }

  dispose() {
    this.disposed = true;
    this.invalidate();
    clearTimeout(this.timer);
    this.paper.removeEventListener("scroll", this.scrolled);
    for (const slot of this.slots) {
      const raster = slot.querySelector("canvas");
      if (raster) raster.width = raster.height = 0;
      slot.remove();
    }
    this.slots = [];
    this.rendered.clear();
    this.original.hidden = false;
    this.paper.classList.remove("reader-flow");
    this.paper.setAttribute("aria-label", "صفحة الكتاب");
  }
}
