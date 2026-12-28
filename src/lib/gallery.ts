import { el, searchable, reviewNotice } from "./local";
const count = el("cover-count"),
  gallery = el("gallery"),
  grade = el<HTMLSelectElement>("grade-filter"),
  review = el<HTMLSelectElement>("review-filter"),
  q = el<HTMLInputElement>("subject-filter"),
  zoom = el<HTMLDialogElement>("zoom-cover");
type Row = {
  version: number;
  title: string;
  grade: number;
  track: string;
  id: string;
  kind: string;
  review: string;
};
const rows: Row[] = [];
function draw() {
  const selected = rows.filter(
    (x) =>
      (!grade.value || x.grade === Number(grade.value)) &&
      (!review.value || x.review === review.value) &&
      searchable(x.title).includes(searchable(q.value)),
  );
  count.textContent =
    "عدد الكتب المعروضة · " + selected.length.toLocaleString("ar-EG");
  gallery.replaceChildren();
  for (const x of selected) {
    const b = document.createElement("button"),
      im = document.createElement("img"),
      title =
        x.title +
        " · " +
        x.grade.toLocaleString("ar-EG") +
        (x.track === "common" ? "" : x.track === "science" ? " علمي" : " أدبي");
    im.src = "/api/v1/books/" + x.id + "/cover?v=" + x.version;
    im.alt = "";
    im.loading = "lazy";
    im.width = 253;
    im.height = 358;
    const notice = reviewNotice(x.review);
    b.append(im, title);
    if (notice) {
      const marker = document.createElement("strong");
      marker.textContent = notice;
      b.append(marker);
    }
    b.onclick = () => {
      el<HTMLImageElement>("cover-full").src = im.src;
      const open = el<HTMLAnchorElement>("open-book");
      open.href = "/books/" + x.id + "/";
      open.onclick = () => {
        try {
          sessionStorage.setItem(
            "kb:return",
            JSON.stringify({
              id: x.id,
              path: "/covers/#return",
              grade: grade.value,
              review: review.value,
              subject: q.value,
            }),
          );
        } catch {}
      };
      el("cover-notice").textContent = notice;
      zoom.setAttribute("aria-label", title);
      zoom.showModal();
    };
    gallery.append(b);
  }
}
async function start() {
  if (!document.documentElement.dataset.trial) {
    count.textContent = "لا توجد أغلفة متاحة في هذه البيئة.";
    return;
  }
  for (let page = 1; page <= 5; page++) {
    const r = await fetch("/api/v1/books?scope=trial&page=" + page);
    if (!r.ok) throw Error();
    const { items, more } = await r.json();
    rows.push(...items.filter((i: Row) => i.kind === "trial"));
    if (!more) break;
  }
  if (location.hash === "#return") {
    try {
      const back = JSON.parse(sessionStorage.getItem("kb:return") || "null");
      if (back?.path === "/covers/#return") {
        grade.value = back.grade;
        review.value = back.review;
        q.value = String(back.subject || "").slice(0, 80);
      }
    } catch {}
  }
  grade.onchange = review.onchange = q.oninput = draw;
  draw();
}
start().catch(() => {
  count.textContent = "تعذّر تحميل الأغلفة. حدّث الصفحة لإعادة المحاولة.";
});

document.documentElement.dataset.pageReady = "true";
