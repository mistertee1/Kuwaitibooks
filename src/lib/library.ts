import { read, store, favorites, el, reviewNotice } from "./local";
const trial =
  !!document.documentElement.dataset.trial &&
  !new URLSearchParams(location.search).has("samples");
type Item = {
  kind: string;
  version: number;
  review?: string;
  id: string;
  title: string;
  grade: number;
  semester: number;
  pages: number;
  track: string;
};
const quick = el("quick"),
  filters = el("filters"),
  message = el("message"),
  results = el("results"),
  query = el<HTMLInputElement>("query");
const params = new URLSearchParams(location.search);
const trackLabel: Record<string, string> = {
  science: "علمي",
  literary: "أدبي",
  common: "مشترك",
};
function legacy() {
  if (!location.hash || !quick) return;
  let parts: string[];
  try {
    parts = location.hash
      .replace(/^#\/?/, "")
      .split("/")
      .map(decodeURIComponent);
  } catch {
    return;
  }
  const [slug, g, third, fourth] = parts;
  if (slug === "book" && parts.length === 2 && /^[a-z0-9-]{3,120}$/.test(g))
    return location.replace("/books/" + g + "/");
  if (["about", "privacy", "contact", "method"].includes(slug))
    return location.replace("/" + slug + "/");
  const p = new URLSearchParams();
  if (slug === "search") p.set("q", parts.slice(1).join(" "));
  else if (
    slug === "book" ||
    ["primary", "middle", "secondary"].includes(slug)
  ) {
    if (g && /^(?:[1-9]|1[0-2])$/.test(g)) p.set("grade", g);
    else if (slug !== "book") p.set("stage", slug);
    if (slug === "book" && fourth) p.set("q", fourth);
    if (["sci", "lit"].includes(third))
      p.set("track", third === "sci" ? "science" : "literary");
    const sem = parts.find((s) => /^sem[12]$/.test(s));
    if (sem) p.set("semester", sem.slice(-1));
  } else return;
  location.replace("/library/?" + p);
}
legacy();
const selects = Array.from(
  document.querySelectorAll<HTMLSelectElement>("#filters select"),
);
const grade = selects[0];
let pending: AbortController | undefined;
function show(item: Item, container: HTMLElement = results) {
  const a = document.createElement("a"),
    title = document.createElement("strong"),
    meta = document.createElement("span"),
    go = document.createElement("b");
  a.href = "/books/" + item.id + "/";
  title.textContent = item.title;
  meta.textContent =
    "الصف " +
    item.grade +
    " · الفصل " +
    item.semester +
    " · " +
    trackLabel[item.track] +
    " · " +
    item.pages +
    " صفحة";
  go.textContent = "عرض الكتاب";
  if (filters)
    a.addEventListener("click", () => {
      try {
        sessionStorage.setItem(
          "kb:return",
          JSON.stringify({
            id: item.id,
            path: location.pathname + location.search,
          }),
        );
      } catch {}
    });
  if (item.kind === "trial") {
    const img = document.createElement("img");
    img.src = "/api/v1/books/" + item.id + "/cover?v=" + item.version;
    img.loading = "lazy";
    img.width = 100;
    img.height = 142;
    img.alt = "";
    a.className = "illustrated";
    a.append(img);
    const notice = reviewNotice(item.review);
    if (notice) meta.textContent += " · " + notice;
  }
  a.append(title, meta, go);
  container.append(a);
}
async function load(push = false) {
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  results.replaceChildren();
  if (quick) {
    quick.hidden = !query.value.trim();
    if (quick.hidden) return;
  }
  if (filters) {
    const g = Number(grade.value),
      stage = params.get("stage") || "";
    el("track").hidden =
      (g > 0 && g < 11) || ["primary", "middle"].includes(stage);
    if (el("track").hidden) {
      selects[2].value = "";
      params.delete("track");
    }
    if (g) store("grade", String(g));
    const stages: Record<string, string> = {
      primary: "الابتدائي",
      middle: "المتوسط",
      secondary: "الثانوي",
    };
    el("heading").textContent = params.has("saved")
      ? "المفضلة"
      : g
        ? "كتب الصف " + g
        : stages[stage]
          ? "كتب " + stages[stage]
          : "مكتبة الكتب";
    if (push) history.pushState(null, "", "/library/?" + params);
    el("next").hidden = true;
    el("prev").hidden = Number(params.get("page") || 1) <= 1;
  }
  message.textContent = "جارٍ البحث…";
  const p = new URLSearchParams(params);
  if (trial) p.set("scope", "trial");
  if (p.has("saved")) {
    if (!favorites().size) {
      message.textContent =
        "ما حفظت أي كتاب بعد. افتح كتاب واضغط «أضف للمفضلة».";
      return;
    }
    p.set("ids", [...favorites()].join(","));
  }
  try {
    const res = await fetch("/api/v1/books?" + p, {
      signal: controller.signal,
    });
    if (!res.ok) throw Error();
    const { items, more }: { items: Item[]; more: boolean } = await res.json();
    if (controller.signal.aborted) return;
    if (filters) el("next").hidden = !more;
    message.textContent = items.length
      ? "الكتب المتاحة"
      : params.get("semester") === "2"
        ? "ما في كتب منشورة للفصل الثاني بهالاختيار. جرّب الفصل الأول."
        : params.has("q")
          ? "ما لقينا كتاب متاح. جرّب اسم المادة أو غيّر الصف."
          : "ما في كتب منشورة بهالاختيار حالياً. تقدر تغيّر الصف أو الفصل.";
    items.slice(0, quick ? 4 : 24).forEach((item) => show(item));
  } catch {
    if (controller.signal.aborted) return;
    message.textContent = "تعذّر فتح المكتبة. ";
    const retry = document.createElement("button");
    retry.textContent = "حاول مرة ثانية";
    retry.onclick = () => load();
    message.append(retry);
  }
}
function update(k: string, v: string) {
  if (v) params.set(k, v);
  else params.delete(k);
  if (k !== "page") params.delete("page");
  if (k === "grade") params.delete("stage");
}
function restore() {
  query.value = params.get("q") || "";
  selects.forEach((s) => (s.value = params.get(s.name) || ""));
  void load();
}
if (quick && /^(?:[1-9]|1[0-2])$/.test(read("grade"))) {
  const a = el<HTMLAnchorElement>("last");
  a.hidden = false;
  a.textContent = "رجوع للصف " + read("grade");
  a.href = "/library/?grade=" + read("grade");
}
if (filters) {
  for (const s of selects)
    s.onchange = () => {
      clearTimeout(timer);
      update("q", query.value.trim());
      update(s.name, s.value);
      void load(true);
    };
  for (const [id, delta] of [
    ["prev", -1],
    ["next", 1],
  ] as const)
    el(id).onclick = () => {
      update("page", String(Number(params.get("page") || 1) + delta));
      void load(true);
    };
  fetch("/api/v1/subjects" + (trial ? "?scope=trial" : ""))
    .then((r) => r.json())
    .then((items: { subject: string; subject_name: string }[]) => {
      for (const item of items)
        selects[3].add(new Option(item.subject_name, item.subject));
      selects[3].value = params.get("subject") || "";
    })
    .catch(() => {
      selects[3].disabled = true;
    });
  if (query.value && query.value.trim() !== (params.get("q") || "")) {
    update("q", query.value.trim());
    history.replaceState(null, "", "/library/?" + params);
  }
  restore();
  window.onpopstate = () => {
    clearTimeout(timer);
    for (const key of Array.from(params.keys())) params.delete(key);
    new URLSearchParams(location.search).forEach((v, k) => params.set(k, v));
    restore();
  };
}
let timer = 0;
query.oninput = () => {
  clearTimeout(timer);
  pending?.abort();
  // Save the filter before the wait. Never navigate from results of an older query.
  update("q", query.value.trim());
  if (filters) {
    history.replaceState(null, "", "/library/?" + params);
    el("prev").hidden = el("next").hidden = true;
  }
  results.replaceChildren();
  message.textContent = "جارٍ البحث…";
  if (quick) quick.hidden = !query.value.trim();
  timer = window.setTimeout(() => void load(), 300);
};
el("search").onsubmit = (e) => {
  e.preventDefault();
  clearTimeout(timer);
  update("q", query.value.trim());
  if (quick) location.assign("/library/?" + params);
  else void load(true);
};
window.addEventListener("pageshow", (e) => {
  if (e.persisted) void load();
});

if (quick) {
  const recent = el("resume");
  const cover = el<HTMLImageElement>("resume-cover");
  const link = el<HTMLAnchorElement>("resume-link");
  const ar = (n: number) => n.toLocaleString("ar-EG");
  let request = 0;
  async function resume() {
    const serial = ++request;
    recent.hidden = true;
    const key = read("recent");
    if (!/^[a-z0-9-]{3,120}:[1-9][0-9]{0,14}$/.test(key)) return;
    const [id, version] = key.split(":");
    const page = Number(read(key));
    if (!Number.isSafeInteger(page) || page < 1) return;
    try {
      // Revalidate the edition. Never retain a title, cover or PDF on the device.
      const response = await fetch("/api/v1/books/" + id + "?v=" + version);
      if (!response.ok) return;
      const book: Item = await response.json();
      if (
        request !== serial ||
        read("recent") !== key ||
        book.id !== id ||
        book.version !== Number(version) ||
        ![11, 12].includes(book.grade) ||
        !Number.isSafeInteger(book.pages) ||
        page > book.pages
      )
        return;
      const warning = reviewNotice(book.review);
      el("resume-title").textContent = book.title;
      el("resume-location").textContent =
        "الصف " +
        ar(book.grade) +
        " · الصفحة " +
        ar(page) +
        " من " +
        ar(book.pages);
      const progress = el<HTMLProgressElement>("resume-progress");
      progress.max = book.pages;
      progress.value = page;
      el("resume-warning").textContent = warning;
      el("resume-warning").hidden = !warning;
      cover.hidden = false;
      cover.onerror = () => {
        cover.hidden = true;
      };
      cover.src =
        book.kind === "trial"
          ? "/api/v1/books/" + id + "/cover?v=" + version
          : "/brand/mark.svg";
      link.href = "/books/" + id + "/" + (warning ? "" : "#resume");
      link.querySelector("span")!.textContent = warning
        ? "عرض التفاصيل"
        : "متابعة القراءة";
      recent.hidden = false;
    } catch {
      // The rest of the library remains usable when the latest edition can't be verified.
    }
  }
  el("resume-hide").onclick = () => {
    request++;
    recent.hidden = true;
    store("recent", "");
    query.focus();
  };
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === "kb:recent" || e.key === "kb:" + read("recent"))
      void resume();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) void resume();
  });
  void resume();
  const g = read("grade");
  fetch(
    "/api/v1/books?" +
      (trial ? "scope=trial&" : "") +
      (/^(?:[1-9]|1[0-2])$/.test(g) ? "grade=" + g : ""),
  )
    .then((r) => r.json())
    .then(({ items }: { items: Item[] }) => {
      if (!items.length) return;
      for (const item of items.slice(0, 3)) show(item, el("shelf"));
      el("available").hidden = false;
    })
    .catch(() => {});
}

document.documentElement.dataset.pageReady = "true";
