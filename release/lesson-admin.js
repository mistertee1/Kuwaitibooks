import { youtubeId } from "./lesson-store.mjs";
import { showCover } from "./lesson-picture.mjs";
(() => {
  const $ = (id) => document.getElementById("lesson-" + id),
    form = $("editor"),
    pick = $("picker"),
    title = $("title"),
    tag = $("label"),
    link = $("link"),
    msg = $("message"),
    publish = $("publish"),
    save = $("save"),
    hide = $("hide");
  const api = "/api/v1/admin/lessons";
  let list = [],
    row,
    dirty = false;
  function paint() {
    $("name").textContent = title.value.trim() || "عنوان الدرس";
    $("tag").textContent = tag.value.trim() || "درس فيديو";
    const video = youtubeId(link.value.trim());
    showCover(form.querySelector(".lesson-card"), video);
    publish.disabled = !video || !title.value.trim();
  }
  function select(id) {
    dirty = false;
    row = list.find((r) => r.id === id) || {
      id: 0,
      revision: 0,
      title: "",
      label: "",
      link: "",
      published: false,
      impressions: 0,
      clicks: 0,
    };
    pick.value = String(row.id);
    title.value = row.title;
    tag.value = row.label;
    link.value = row.link;
    link.readOnly = !!row.locked;
    save.textContent = row.published ? "تحديث البانر المنشور" : "حفظ مسودة";
    publish.hidden = row.published;
    hide.hidden = !row.published;
    $("metrics").textContent =
      (row.id ? (row.published ? "منشور" : "مخفي") : "درس جديد") +
      " · مرات الظهور " +
      row.impressions.toLocaleString("ar-EG") +
      " · النقرات " +
      row.clicks.toLocaleString("ar-EG");
    msg.textContent = "";
    paint();
  }
  function lock(busy) {
    for (const el of form.elements) el.disabled = busy;
    if (!busy) paint();
  }
  async function reload(id) {
    const r = await fetch(api, { cache: "no-store" });
    if (!r.ok) throw Error();
    list = await r.json();
    pick.replaceChildren(new Option("إضافة درس جديد", "0"));
    for (const item of list)
      pick.add(
        new Option(
          (item.published ? "منشور" : "مخفي") + " · " + item.title,
          String(item.id),
        ),
      );
    form.hidden = false;
    select(id);
  }
  function discard() {
    return !dirty || confirm("تجاهل التعديلات غير المحفوظة؟");
  }
  pick.onchange = () => {
    if (!discard()) pick.value = String(row.id);
    else select(Number(pick.value));
  };
  for (const field of [title, tag, link])
    field.oninput = () => {
      dirty = true;
      paint();
    };
  async function submit(show, undo = false) {
    if (!undo && !form.reportValidity()) return;
    if (
      show &&
      !row.published &&
      !confirm(
        "هل تحققت من نشر الفيديو وإتاحته للطلاب؟ سيظهر البانر في الصفحة الرئيسية.",
      )
    )
      return;
    if (
      undo &&
      !confirm("إخفاء البانر الآن؟ ستبقى العدادات والتفاصيل المحفوظة.")
    )
      return;
    lock(true);
    msg.textContent = "جارٍ الحفظ…";
    let sent = false;
    try {
      const r = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          revision: row.revision,
          title: undo ? row.title : title.value,
          label: undo ? row.label : tag.value,
          link: undo ? row.link : link.value,
          published: show,
        }),
      });
      if (!r.ok) {
        msg.textContent =
          r.status === 409
            ? "الرابط مستخدم أو تغيّر الدرس. حدّث القائمة وراجع البيانات."
            : r.status === 400
              ? "راجع العنوان ورابط فيديو يوتيوب. يُسمح بترك الرابط فارغًا للمسودة فقط."
              : "تعذّر الحفظ. تحقق من اتصالك وصلاحياتك.";
        return;
      }
      sent = true;
      const data = await r.json();
      await reload(data.id);
      msg.textContent = show
        ? "البانر منشور في الصفحة الرئيسية."
        : undo
          ? "تم إخفاء البانر."
          : "حُفظت المسودة دون نشرها.";
    } catch {
      msg.textContent = sent
        ? "تم الحفظ. حدّث القائمة لعرض التغييرات."
        : "تعذّر تأكيد الحفظ. حدّث القائمة قبل المحاولة مجددًا.";
    } finally {
      lock(false);
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    submit(row.published);
  };
  publish.onclick = () => submit(true);
  hide.onclick = () => submit(false, true);
  $("refresh").onclick = async () => {
    if (!discard()) return;
    lock(true);
    try {
      await reload(row.id);
    } catch {
      msg.textContent = "تعذّر تحديث القائمة.";
    } finally {
      lock(false);
    }
  };
  reload(0).catch(() => {
    msg.textContent = "تعذّر تحميل البانرات. أعد فتح اللوحة.";
  });
})();
