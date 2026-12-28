import { el, favorites, read, store, send } from "./local";
import { studyLink } from "./study-sections";
const book = el("book"),
  id = book.dataset.id!,
  version = Number(book.dataset.version),
  pages = Number(book.dataset.pages);
const note = el("note"),
  save = el("save");
try {
  const back = JSON.parse(sessionStorage.getItem("kb:return") || "null");
  if (
    back?.id === id &&
    typeof back.path === "string" &&
    back.path.startsWith("/")
  ) {
    const url = new URL(back.path, location.origin);
    if (
      url.origin === location.origin &&
      ["/library/", "/grades/", "/covers/", "/study/"].includes(url.pathname)
    ) {
      el<HTMLAnchorElement>("back").href = url.href;
      if (url.pathname === "/grades/") el("back").textContent = "العودة للمواد";
      if (url.pathname === "/study/")
        el("back").textContent = "العودة لأقسام المذاكرة";
      if (url.pathname === "/covers/")
        el("back").textContent = "العودة للأغلفة";
    }
  }
} catch {}
function label() {
  const on = favorites().has(id);
  save.setAttribute("aria-pressed", String(on));
  save.querySelector("span:last-child")!.textContent = on
    ? "إزالة من المفضلة"
    : "أضف للمفضلة";
}
label();
save.onclick = () => {
  const set = favorites();
  if (set.has(id)) set.delete(id);
  else if (set.size < 60) set.add(id);
  else {
    note.textContent = "وصلت لحد 60 كتاب. احذف كتاب من المفضلة أولاً.";
    return;
  }
  note.textContent = store("saved", [...set].join(","))
    ? ""
    : "تعذّر الحفظ على هذا الجهاز.";
  label();
};
let downloading = false;
for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-file]"))
  a.onclick = async (e) => {
    e.preventDefault();
    if (downloading) return;
    downloading = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1200);
    let url = a.href;
    try {
      const intent = crypto.randomUUID();
      await send("intents", { id, version, intent }, controller.signal);
      url += "&intent=" + intent;
    } catch {
      // A delayed metric must not block saving the actual PDF.
    } finally {
      clearTimeout(timer);
      downloading = false;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = id + ".pdf";
    link.click();
  };
const form = document.querySelector<HTMLFormElement>("#report form")!;
const reportPage = form.querySelector("input")!;
reportPage.max = String(pages);
form.onsubmit = async (e) => {
  e.preventDefault();
  const btn = form.querySelector("button")!,
    msg = el("report").querySelector("p")!;
  btn.disabled = true;
  try {
    await send("reports", {
      id,
      version,
      page: Number(reportPage.value),
      reason: new FormData(form).get("reason"),
    });
    msg.textContent = "وصل بلاغك، شكرًا لك.";
  } catch {
    msg.textContent = "تعذّر إرسال البلاغ. حاول مرة ثانية.";
  } finally {
    btn.disabled = false;
  }
};
const related = el("related");
const position = id + ":" + version;
let senior = false;
let displayed = false;
function remember() {
  if (senior && displayed && read(position)) store("recent", position);
}
function updateOpenLabel() {
  const n = Number(read(position));
  el("open-label").textContent =
    Number.isInteger(n) && n > 1 && n <= pages
      ? "تابع القراءة · صفحة " + n.toLocaleString("ar-EG")
      : "اقرأ الكتاب";
}
el("reader").addEventListener("pagevisible", () => {
  displayed = true;
  remember();
  updateOpenLabel();
});
updateOpenLabel();
fetch("/api/v1/books/" + id)
  .then((r) => r.json())
  .then((b) => {
    if (
      b.id === id &&
      b.version === version &&
      [11, 12].includes(b.grade) &&
      b.subject
    ) {
      senior = true;
      remember();
      const study = el<HTMLAnchorElement>("book-study");
      study.href =
        studyLink(b.grade, b.track, b.subject) +
        (b.semester === 2 ? "&semester=2" : "");
      study.hidden = false;
    }
    return fetch(
      "/api/v1/books?grade=" +
        b.grade +
        "&semester=" +
        b.semester +
        (b.kind === "trial" ? "&scope=trial" : "") +
        (b.track === "common" ? "" : "&track=" + b.track),
    );
  })
  .then((r) => r.json())
  .then(({ items }) => {
    for (const i of items
      .filter((x: { id: string }) => x.id !== id)
      .slice(0, 4)) {
      const a = document.createElement("a");
      a.href = "/books/" + i.id + "/";
      a.textContent = i.title;
      related.append(a);
      related.hidden = false;
    }
  })
  .catch(() => {});
const opener = el<HTMLButtonElement>("open");
el<HTMLButtonElement>("save").disabled = false;
opener.disabled = false;
const prepareReader = () => {
  void import("./reader").catch(() => {});
};
opener.addEventListener("pointerenter", prepareReader, { once: true });
opener.addEventListener("focus", prepareReader, { once: true });
opener.onclick = async () => {
  opener.disabled = true;
  note.textContent = "جارٍ تجهيز القارئ…";
  try {
    const { open } = await import("./reader");
    note.textContent = "";
    const text = book.dataset.transcript;
    const transcript: string[] = text
      ? JSON.parse(decodeURIComponent(text))
      : [];
    opener.disabled = false;
    await open(id, version, read(id + ":" + version), transcript);
  } catch {
    opener.disabled = false;
    note.textContent = "تعذّر فتح القارئ. أعد المحاولة أو نزّل الملف.";
  }
};
if (
  location.hash === "#resume" &&
  read("recent") === position &&
  read(position)
) {
  history.replaceState(null, "", location.pathname + location.search);
  const back = el<HTMLAnchorElement>("back");
  back.href = "/";
  back.textContent = "العودة للرئيسية";
  opener.click();
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});

document.documentElement.dataset.pageReady = "true";
