import { el, searchable, reviewNotice } from "./local";
import { studyLink } from "./study-sections";
const sections = el("sections"),
  trail = el("trail"),
  count = el("count"),
  heading = el("directory-heading"),
  query = el<HTMLInputElement>("query");
const params = new URLSearchParams(location.search);
const stages = [
  { id: "primary", name: "المرحلة الابتدائية", grades: [1, 2, 3, 4, 5] },
  { id: "middle", name: "المرحلة المتوسطة", grades: [6, 7, 8, 9] },
  { id: "secondary", name: "المرحلة الثانوية", grades: [10, 11, 12] },
];
const tracks = [
  { id: "science", name: "المسار العلمي" },
  { id: "literary", name: "المسار الأدبي" },
];
const numbers =
  "الأول الثاني الثالث الرابع الخامس السادس السابع الثامن التاسع العاشر"
    .split(" ")
    .concat("الحادي عشر", "الثاني عشر");
const ar = (n: number) => n.toLocaleString("ar-EG");
const label = (g: number) => "الصف " + numbers[g - 1];
const g = Number(params.get("grade")),
  stage =
    stages.find((x) => x.grades.includes(g)) ||
    stages.find((x) => x.id === params.get("stage"));
const track =
  g >= 11 && g <= 12
    ? tracks.find((x) => x.id === params.get("track"))
    : undefined;
const selected = stage?.grades.includes(g);
const home = "/grades/",
  gradeURL = home + "?grade=" + g;
function add(container: HTMLElement, tag: string, text: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  container.append(node);
  return node;
}
function crumb(name: string, path: string) {
  const link = document.createElement("a");
  link.href = path;
  link.textContent = name;
  trail.append(link);
}
function card(
  title: string,
  path: string,
  description: string,
  action: string,
  art?: string,
  number?: number,
) {
  const link = document.createElement("a");
  link.href = path;
  if (path.startsWith("/books/"))
    link.addEventListener("click", () => {
      try {
        sessionStorage.setItem(
          "kb:return",
          JSON.stringify({
            id: path.split("/")[2],
            path: location.pathname + location.search + location.hash,
          }),
        );
      } catch {}
    });
  link.className = "folder";
  if (art) {
    const img = document.createElement("img");
    img.src = art;
    img.alt = "";
    img.width = 66;
    img.height = 66;
    link.append(img);
  } else add(link, "b", number ? ar(number) : "◈");
  const copy = add(link, "div", "");
  add(copy, "h2", title);
  add(copy, "p", description);
  const foot = add(link, "strong", action);
  add(foot, "span", "←").setAttribute("aria-hidden", "true");
  sections.append(link);
}
function paint() {
  const term = searchable(query.value);
  sections.replaceChildren();
  trail.replaceChildren();
  crumb("الصفوف الدراسية", home);
  if (!term && stage) crumb(stage.name, home + "?stage=" + stage.id);
  if (!term && selected) crumb(label(g), gradeURL);
  if (!term && track) crumb(track.name, gradeURL + "&track=" + track.id);
  trail.lastElementChild?.setAttribute("aria-current", "page");
  const hasBooks = !!term || !!(selected && (g < 11 || track));
  const study = el<HTMLAnchorElement>("grade-study");
  study.hidden = !selected || !!term || g < 11;
  if (selected) study.href = studyLink(g, track?.id || "");
  heading.textContent = term
    ? "نتائج البحث"
    : !stage
      ? "اختر المرحلة الدراسية"
      : !selected
        ? "اختر الصف"
        : hasBooks
          ? "مواد " + label(g)
          : "اختر المسار";
  if (term) {
    for (const x of stages) {
      if (searchable(x.name).includes(term))
        card(
          x.name,
          home + "?stage=" + x.id,
          ar(x.grades.length) + " صفوف",
          "اختيار الصف",
          "/art/" + x.id + ".webp",
        );
      for (const n of x.grades)
        if (searchable(label(n)).includes(term) || term === String(n))
          card(
            label(n),
            home + "?grade=" + n,
            x.name,
            "استكشاف الصف",
            undefined,
            n,
          );
    }
  } else if (!stage) {
    for (const x of stages)
      card(
        x.name,
        home + "?stage=" + x.id,
        "من " + label(x.grades[0]) + " إلى " + numbers[x.grades.at(-1)! - 1],
        ar(x.grades.length) + " صفوف",
        "/art/" + x.id + ".webp",
      );
  } else if (!selected) {
    for (const n of stage.grades)
      card(
        label(n),
        home + "?grade=" + n,
        n >= 11 ? "علمي وأدبي" : stage.name,
        n >= 11 ? "اختيار المسار" : "استعراض المواد",
        undefined,
        n,
      );
  } else if (!hasBooks) {
    for (const t of tracks)
      card(
        t.name,
        gradeURL + "&track=" + t.id,
        label(g),
        "استعراض المواد",
        "/art/" + (t.id === "science" ? "secondary" : "middle") + ".webp",
      );
  }
  if (hasBooks) void books(term, ++serial);
  else {
    serial++;
    count.textContent = ar(sections.childElementCount) + " أقسام";
  }
}
let serial = 0;
async function books(term: string, token: number) {
  const p = term
    ? new URLSearchParams({ q: term })
    : new URLSearchParams({ grade: String(g) });
  if (!term && track) p.set("track", track.id);
  if (document.documentElement.dataset.trial) p.set("scope", "trial");
  count.textContent = "جارٍ تحميل المواد…";
  try {
    const r = await fetch("/api/v1/books?" + p);
    if (!r.ok) throw Error();
    const { items, more } = await r.json();
    if (token !== serial) return;
    for (const b of items) {
      card(
        b.title,
        "/books/" + b.id + "/",
        label(b.grade) +
          " · " +
          (b.semester === 1 ? "الفصل الأول" : "الفصل الثاني") +
          (b.track === "common"
            ? ""
            : b.track === "science"
              ? " · علمي"
              : " · أدبي"),
        reviewNotice(b.review) || "عرض الكتاب",
        b.kind === "trial"
          ? "/api/v1/books/" + b.id + "/cover?v=" + b.version
          : "/brand/mark.svg",
      );
    }
    if (more)
      card("جميع النتائج", "/library/?" + p, "تصفّح بقية الكتب", "فتح المكتبة");
    count.textContent = sections.childElementCount
      ? term
        ? "النتائج المتاحة"
        : "عدد الكتب · " + ar(items.length)
      : "لا توجد كتب بهذا الاختيار حاليًا.";
  } catch {
    if (token === serial) {
      count.textContent = "تعذّر تحميل الكتب.";
      const button = add(sections, "button", "إعادة المحاولة");
      button.onclick = paint;
    }
  }
}
let timer = 0;
query.placeholder = "ابحث بالصف أو باسم المادة";
function restoreQuery() {
  query.value = (
    new URLSearchParams(location.hash.slice(1)).get("q") || ""
  ).slice(0, query.maxLength);
  clearTimeout(timer);
  paint();
}
query.oninput = () => {
  history.replaceState(
    null,
    "",
    location.pathname +
      location.search +
      (query.value ? "#" + new URLSearchParams({ q: query.value }) : ""),
  );
  serial++;
  clearTimeout(timer);
  timer = window.setTimeout(paint, 220);
};
el("search").onsubmit = (e) => {
  e.preventDefault();
  clearTimeout(timer);
  paint();
};
window.addEventListener("popstate", restoreQuery);
restoreQuery();
