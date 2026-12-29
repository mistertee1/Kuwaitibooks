import { el, reviewNotice, searchable, saveSearch } from "./local";
import catalogue from "./study-index.json";
import { sections, subjects } from "./study-sections";

type Group = (typeof catalogue)[number];
type Book = Pick<Group, "grade" | "track" | "subject"> & {
  id: string;
  review?: string;
  kind?: string;
  version?: number;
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
const query = el<HTMLInputElement>("study-query");
const retrySlot = el("study-retry");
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
  // Keep free-form searches out of requests and referrer headers.
  return (
    "/study/?" +
    p +
    (query.value ? "#" + new URLSearchParams({ q: query.value }) : "")
  );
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
  query.value = (
    new URLSearchParams(location.hash.slice(1)).get("q") || ""
  ).slice(0, query.maxLength);
  grade.value = /^1[12]$/.test(p.get("grade") || "") ? p.get("grade")! : "12";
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
const aliases: Record<string, string> = {
  "question-bank": "بنك اسئلة",
  "model-exam": "نموذج اختبار امتحان",
  "past-exams": "اختبار سابق امتحانات سابقة",
  "short-tests": "اختبار قصير",
  "mind-maps": "خريطة ذهنية",
  "language-functions": "language functions",
  terms: "تعريف تعاريف",
  geology: "جيولوجيا",
  english: "انجليزي انكليزي انكليزية",
  it: "حاسوب حاسبات",
};
function renderGroup(g: Group, slots: Map<Group, HTMLElement>) {
  const matching = sections.filter(
    ([key]) =>
      (!current || current === key) && allowed(g, key) && parts(key).length,
  );
  if (!matching.length) return;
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
  add(details, "summary");
  const files = add(details, "div");
  files.className = "study-files";
  for (const [key, title] of matching) {
    const models =
      key === "model-exam" ? ["النموذج الأول", "النموذج الثاني"] : [title];
    for (const [modelIndex, model] of models.entries()) {
      const row = add(files, "div");
      row.className = "study-row";
      row.dataset.keywords = searchable(
        [name, aliases[g.subject], title, model, aliases[key]].join(" "),
      );
      add(row, "strong", model);
      const choices = add(row, "div");
      for (const edition of parts(key)) {
        const choice = add(choices, "span", editions[edition]);
        if (document.documentElement.dataset.studyFiles) {
          const subjectKey = g.subject === "math" ? "maths" : g.subject;
          const part =
            key === "model-exam" ? key + "-" + (modelIndex + 1) : key;
          const suffix = edition === "single" ? part : part + "-" + edition;
          const id =
            "kuwaiti-books-" +
            subjectKey +
            "-" +
            g.grade +
            (g.track === "literary" ? "-lit" : "") +
            "-s1-" +
            suffix;
          const prefix = "/api/v1/study/" + id;
          const label = model + "، " + editions[edition] + "، " + name;
          for (const [action, title] of [
            ["preview", "معاينة"],
            ["download", "تنزيل"],
          ]) {
            choice.append(document.createTextNode(" · "));
            const a = document.createElement("a");
            a.href = prefix + "/" + action;
            a.textContent = title;
            a.setAttribute("aria-label", title + " " + label);
            choice.append(a);
          }
        }
      }
      const ready =
        g.grade === 12 &&
        g.subject === "biology" &&
        ["terms", "quick-revision"].includes(key);
      add(
        row,
        "small",
        document.documentElement.dataset.studyFiles
          ? "متاح للتجربة · قيد المراجعة العلمية"
          : ready
            ? "للتدقيق العلمي"
            : "قيد المراجعة",
      );
    }
  }
  panel.append(details);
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
      if (!b) {
        add(slot, "small", "الكتاب المدرسي غير متاح حاليًا");
        continue;
      }
      const link = document.createElement("a");
      link.href = "/books/" + b.id + "/";
      link.textContent = "فتح الكتاب المدرسي ←";
      link.setAttribute(
        "aria-label",
        "فتح الكتاب المدرسي، " + subjects[g.subject] + "، " + labels[g.track],
      );
      if (b.kind === "trial" && Number.isSafeInteger(b.version)) {
        const cover = document.createElement("img");
        cover.alt = "";
        cover.loading = "lazy";
        cover.width = 50;
        cover.height = 71;
        cover.src = "/api/v1/books/" + b.id + "/cover?v=" + b.version;
        cover.onerror = () => cover.remove();
        link.prepend(cover);
      }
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
      const retry = add(retrySlot, "button", "إعادة تحميل روابط الكتب");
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
  retrySlot.replaceChildren();
  const slots = new Map<Group, HTMLElement>();
  if (term.value === "1")
    for (const g of groups)
      if (!subject.value || subject.value === g.subject) renderGroup(g, slots);
  filterRows();
  if (slots.size) void attachBooks(slots);
}
function filterRows() {
  const words = searchable(query.value).split(" ").filter(Boolean);
  let count = 0;
  for (const panel of list.querySelectorAll<HTMLElement>(".study-group")) {
    let groupCount = 0;
    for (const row of panel.querySelectorAll<HTMLElement>(".study-row")) {
      row.hidden = !words.every((word) => row.dataset.keywords!.includes(word));
      if (!row.hidden) groupCount += row.querySelectorAll("span").length;
    }
    panel.hidden = !groupCount;
    panel.querySelector("summary")!.textContent =
      "تفاصيل الملفات · " + ar(groupCount);
    panel.querySelector("details")!.open = !!(
      words.length ||
      current ||
      subject.value
    );
    count += groupCount;
  }
  list.classList.toggle(
    "single-result",
    list.querySelectorAll("article:not([hidden])").length === 1,
  );
  counter.textContent = count ? "عدد الملفات · " + ar(count) : "";
  info.textContent = count
    ? document.documentElement.dataset.studyFiles
      ? "يمكنك معاينة ملفات المذاكرة وتنزيلها للتجربة. لا تزال قيد المراجعة العلمية."
      : "يمكنك فتح الكتاب المدرسي المتاح. ملفات المذاكرة قيد المراجعة ولا تتاح للتنزيل بعد."
    : term.value === "2"
      ? "لم تُضف حزم الفصل الثاني بعد."
      : words.length
        ? "لا توجد نتائج مطابقة ضمن اختياراتك."
        : "لا توجد ملفات بهذا الاختيار. جرّب قسمًا أو نسخة أخرى.";
  if (!count) {
    const reset = add(
      info,
      "button",
      term.value === "2"
        ? "عرض الفصل الأول"
        : words.length
          ? "مسح البحث"
          : "عرض جميع الأقسام والنسخ",
    );
    reset.onclick = () => {
      if (term.value === "2") term.value = "1";
      else if (words.length) {
        query.value = "";
        searchChanged();
        query.focus();
        return;
      } else {
        current = "";
        version.value = "";
      }
      draw(true);
    };
  }
}
function searchChanged() {
  filterRows();
  history.replaceState(null, "", path(current));
  for (const link of [...links, all])
    link.href = path(link.dataset.section || "");
}
query.oninput = searchChanged;
el("study-find").onsubmit = (e) => {
  e.preventDefault();
  el("study-title").focus();
};
el("study-reset").onclick = () => {
  query.value = track.value = version.value = current = "";
  term.value = "1";
  draw(true, "");
  query.focus();
};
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
if (query.value) saveSearch(query.value);
window.addEventListener("popstate", restore);
restore();

document.documentElement.dataset.pageReady = "true";
