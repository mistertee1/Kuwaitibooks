import { el, favorites, read, store, send } from "./local";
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
    back.path.startsWith("/library/")
  ) {
    const url = new URL(back.path, location.origin);
    if (url.origin === location.origin && url.pathname === "/library/")
      el<HTMLAnchorElement>("back").href = url.href;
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
for (const a of document.querySelectorAll<HTMLAnchorElement>("[data-file]"))
  a.onclick = async (e) => {
    e.preventDefault();
    const intent = crypto.randomUUID();
    await send("intents", { id, version, intent }).catch(() => {});
    const link = document.createElement("a");
    link.href = a.href + "&intent=" + intent;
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
fetch("/api/v1/books/" + id)
  .then((r) => r.json())
  .then((b) =>
    fetch(
      "/api/v1/books?grade=" +
        b.grade +
        "&semester=" +
        b.semester +
        (b.track === "common" ? "" : "&track=" + b.track),
    ),
  )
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
el("open").onclick = async () => {
  try {
    const { open } = await import("./reader");
    await open(id, version, read(id + ":" + version));
  } catch {
    note.textContent = "تعذّر فتح القارئ. أعد المحاولة أو نزّل الملف.";
  }
};
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
