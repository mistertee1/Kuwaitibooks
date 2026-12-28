import { el, reviewNotice } from "./local";
import catalogue from "./study-index.json";
import { sections, subjects } from "./study-sections";

type Group = (typeof catalogue)[number];
type Book = Pick<Group, "grade" | "track" | "subject"> & {
  id: string;
  review?: string;
  semester: number;
};
const select = (name: string) => el<HTMLSelectElement>("study-" + name);
const grade = select("grade"),
  term = select("term"),
  track = select("track"),
  subject = select("subject"),
  version = select("version");
const list = el("study-list"),
  counter = el("study-count"),
  info = el("study-info");
const all = el<HTMLAnchorElement>("all-sections");
const links = document.querySelectorAll<HTMLAnchorElement>(".study-choices a");
const ar = (n: number) => n.toLocaleString("ar-EG");
const editions = {
  solved: "محلولة",
  unsolved: "غير محلولة",
  single: "نسخة واحدة",
};
let current = "",
  pending: AbortController | undefined;
const labels: Record<string, string> = {
  science: "علمي",
  literary: "أدبي",
  common: "مشترك",
};
function add(parent: HTMLElement, tag: string, text = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}
function path(section: string) {
  const p = new URLSearchParams({ grade: grade.value });
  if (term.value === "2") p.set("semester", "2");
  if (track.value) p.set("track", track.value);
  if (subject.value) p.set("subject", subject.value);
  if (version.value) p.set("version", version.value);
  if (section) p.set("section", section);
  return "/study/?" + p;
}
function allowed(group: Group, key: string) {
  return (
    (key !== "language-functions" || group.subject === "english") &&
    (key !== "past-exams" || group.past)
  );
}
function parts(key: string) {
  const variants: (keyof typeof editions)[] = [
    "terms",
    "quick-revision",
    "mind-maps",
  ].includes(key)
    ? ["single"]
    : ["solved", "unsolved"];
  return variants.filter((v) => !version.value || version.value === v);
}
function options(previous: string) {
  el("study-track-label").hidden = Number(grade.value) < 11;
  if (el("study-track-label").hidden) track.value = "";
  const groups = catalogue.filter(
    (g) =>
      g.grade === Number(grade.value) &&
      (!track.value || g.track === "common" || g.track === track.value),
  );
  const available = Array.from(new Set(groups.map((g) => g.subject)));
  subject.replaceChildren(new Option("كل المواد", ""));
  for (const id of available) subject.add(new Option(subjects[id], id));
  subject.value = available.includes(previous) ? previous : "";
  return groups;
}
function restore() {
  const p = new URLSearchParams(location.search);
  grade.value = /^([1-9]|1[0-2])$/.test(p.get("grade") || "")
    ? p.get("grade")!
    : "12";
  term.value = p.get("semester") === "2" ? "2" : "1";
  track.value = ["science", "literary"].includes(p.get("track") || "")
    ? p.get("track")!
    : "";
  version.value = ["solved", "unsolved"].includes(p.get("version") || "")
    ? p.get("version")!
    : "";
  current = sections.find((s) => s[0] === p.get("section"))?.[0] || "";
  draw(false, p.get("subject") || "");
}
function renderGroup(g: Group, slots: Map<Group, HTMLElement>) {
  const matching = sections.filter(
    ([key]) =>
      (!current || current === key) && allowed(g, key) && parts(key).length,
  );
  if (!matching.length) return 0;
  const panel = add(list, "article");
  panel.className = "study-group";
  const header = add(panel, "div");
  header.className = "study-head";
  const name =
    subjects[g.subject] + (g.grade >= 11 ? " · " + labels[g.track] : "");
  add(header, "h3", name);
  const slot = add(header, "div");
  slots.set(g, slot);
  const details = document.createElement("details");
  const summary = add(details, "summary");
  const files = add(details, "div");
  files.className = "study-files";
  let count = 0;
  for (const [key, title] of matching) {
    const models =
      key === "model-exam" ? ["النموذج الأول", "النموذج الثاني"] : [title];
    for (const model of models) {
      const row = add(files, "div");
      row.className = "study-row";
      add(row, "strong", model);
      const choices = add(row, "div");
      for (const edition of parts(key)) {
        add(choices, "span", editions[edition]);
        count++;
      }
      const ready =
        g.grade === 12 &&
        g.subject === "biology" &&
        ["terms", "quick-revision"].includes(key);
      add(row, "small", ready ? "للتدقيق العلمي" : "قيد المراجعة");
    }
  }
  summary.textContent = "تفاصيل الملفات · " + ar(count);
  details.open = !!current || !!subject.value;
  panel.append(details);
  return count;
}
async function attachBooks(slots: Map<Group, HTMLElement>) {
  const c = new AbortController();
  pending = c;
  const p = new URLSearchParams({ grade: grade.value, semester: term.value });
  if (document.documentElement.dataset.trial) p.set("scope", "trial");
  try {
    const response = await fetch("/api/v1/books?" + p, { signal: c.signal });
    if (!response.ok) throw Error();
    const { items }: { items: Book[] } = await response.json();
    if (c.signal.aborted) return;
    for (const [g, slot] of slots) {
      const b = items.find(
        (b) =>
          b.grade === g.grade &&
          b.subject === g.subject &&
          b.track === g.track &&
          b.semester === 1 &&
          /^[a-z0-9-]+$/.test(b.id),
      );
      if (!b) continue;
      const link = document.createElement("a");
      link.href = "/books/" + b.id + "/";
      link.textContent = "فتح الكتاب المدرسي ←";
      link.onclick = () => {
        try {
          sessionStorage.setItem(
            "kb:return",
            JSON.stringify({ id: b.id, path: path(current) }),
          );
        } catch {}
      };
      const note = reviewNotice(b.review);
      if (note) add(slot, "small", note);
      slot.append(link);
    }
  } catch {
    if (!c.signal.aborted) {
      const retry = add(info, "button", "إعادة تحميل روابط الكتب");
      retry.onclick = () => draw(false);
    }
  }
}
function draw(push: boolean, previous = subject.value) {
  pending?.abort();
  const groups = options(previous);
  if (
    subject.value &&
    subject.value !== "english" &&
    current === "language-functions"
  )
    current = "";
  for (const link of links) {
    const key = link.dataset.section!;
    link.hidden =
      key === "language-functions" &&
      !!subject.value &&
      subject.value !== "english";
    link.href = path(key);
    if (key === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  all.href = path("");
  if (!current) all.setAttribute("aria-current", "true");
  else all.removeAttribute("aria-current");
  if (push) history.pushState(null, "", path(current));
  const target = el<HTMLAnchorElement>("study-back");
  target.href =
    "/grades/?grade=" +
    grade.value +
    (track.value ? "&track=" + track.value : "");
  el("study-title").textContent =
    (sections.find((s) => s[0] === current)?.[1] || "ملفات المواد") +
    " · الصف " +
    ar(Number(grade.value));
  list.replaceChildren();
  const slots = new Map<Group, HTMLElement>();
  let count = 0;
  if (term.value === "1")
    for (const g of groups)
      if (!subject.value || subject.value === g.subject)
        count += renderGroup(g, slots);
  counter.textContent = count ? "عدد الملفات · " + ar(count) : "";
  info.textContent = count
    ? "يمكنك فتح الكتاب المدرسي المتاح. ملفات المذاكرة قيد المراجعة ولا تتاح للتنزيل بعد."
    : term.value === "2"
      ? "لم تُضف حزم الفصل الثاني بعد."
      : "لا توجد ملفات بهذا الاختيار. جرّب قسمًا أو نسخة أخرى.";
  if (!count) {
    const reset = add(
      info,
      "button",
      term.value === "2" ? "عرض الفصل الأول" : "عرض جميع الأقسام والنسخ",
    );
    reset.onclick = () => {
      if (term.value === "2") term.value = "1";
      else {
        current = "";
        version.value = "";
      }
      draw(true);
    };
  } else void attachBooks(slots);
}
for (const field of [grade, term, track, subject, version])
  field.onchange = () => draw(true, field === grade ? "" : subject.value);
for (const link of [...links, all])
  link.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    current = link.dataset.section || "";
    draw(true);
    el("study-title").focus({ preventScroll: true });
    el("study-results").scrollIntoView({ block: "start" });
  };
window.addEventListener("popstate", restore);
restore();
