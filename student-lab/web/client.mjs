import { searchTopics } from "./lookup.mjs";
import { matchesBook, folios, selectedAxes, rephrase } from "./central.mjs";
import { directory } from "./literary.mjs";
import { track, inTrack, locators } from "./scope.mjs";
import { compose, material, restyle } from "./compose.mjs";
import { diagram } from "./diagram.mjs";
let generated = null,
  density = 1;
import { art, samples, headings, sourceMap } from "./samples.mjs";
import { pdf, word } from "./export.mjs";
const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value.trim(),
  say = (s) => ($("lab-status").textContent = s);
const dir = directory(LAB_INDEX);
// Aggregate lab measurement only: allowlisted dimensions, no student name,
// section, free-text topic, notes or images ever leave the device. GPC/DNT
// are honoured here and again on the server. Failure never blocks the tool.
let draftId = null, sourceKind = "", initiatedDraft = false;
let settings = {lab:true,report:true,project:true,research:true,knowledge:true,export:true,rating:true,suspended:[]};
try { Object.assign(settings, JSON.parse($("lab").dataset.settings || "{}")); } catch {}
const sourceAllowed = () => settings.knowledge && !settings.suspended.includes("g" + sub?.grade + "-" + sub?.id);
const generationAllowed = () => settings.lab && settings[val("kind")] && (!currentLesson() || sourceAllowed());
function applySettings() {
  for (const option of $("kind").options) option.disabled = !settings[option.value];
  for (const id of ["rate-helpful","rate-unhelpful","rate-reason"]) if ($(id)) $(id).disabled = !settings.lab || !settings.rating;
  intro();
  paint();
}
async function refreshSettings() {
  try {
    const response = await fetch("/api/v1/lab/settings", { cache: "no-store" });
    if (!response.ok) return;
    const next = await response.json();
    if (JSON.stringify(settings) !== JSON.stringify(next)) {
      settings = next;
      applySettings();
    }
  } catch {} // Local drafts remain available when offline; last known switches apply.
}
const optedOut = () =>
  navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
function labDims(extra = {}) {
  const lessonIndex = sub?.topics.findIndex((t) => t[0] === val("lesson")) ?? -1;
  return {
    grade: sub?.grade || +val("grade") || 0,
    track: sub ? track(sub) : "",
    subject: sub?.id || "",
    semester: 1,
    documentType: val("kind"),
    pages: +val("pages"),
    templateId: "layout-" + Math.max(0, $("layout").selectedIndex),
    language: sub?.id === "english" ? "en" : sub?.id === "french" ? "fr" : "ar",
    lessonId:
      sub && lessonIndex >= 0
        ? "g" + sub.grade + "-" + sub.id + "-l" + lessonIndex
        : "unknown",
    sourceKind,
    ...extra,
  };
}
function trackLab(event, extra = {}) {
  if (optedOut() || document.visibilityState !== "visible") return;
  try {
    return fetch("/api/v1/lab/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, ...labDims(extra) }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
const newOp = () =>
  crypto.randomUUID ? crypto.randomUUID() : undefined;
const nums = (n) => n.toLocaleString("ar-EG");
const choices = (el, arr) =>
  el.replaceChildren(...arr.map(([title, key]) => new Option(title, key)));
const palette = [
  "08665A",
  "142D35",
  "204673",
  "1F5488",
  "4E397B",
  "593358",
  "86344D",
  "733526",
  "6C501C",
  "425620",
  "176047",
  "1B575E",
  "34495E",
  "334155",
  "3A3471",
  "612A79",
  "7D2B3F",
  "813E1C",
  "5B4C39",
  "313638",
];
choices(
  $("accent"),
  "زمردي بترولي كحلي أزرق بنفسجي برقوقي توتي طوبي نحاسي زيتوني أخضر فيروزي فولاذي أردوازي نيلي أرجواني عنابي بني قهوة فحمي"
    .split(" ")
    .map((t, i) => [t, "#" + palette[i]]),
);
choices(
  $("grade"),
  Array.from({ length: 12 }, (_, i) => ["الصف " + nums(i + 1), i + 1]),
);
let sub,
  en,
  pg = 0,
  custom = null,
  picture = null,
  rows = [],
  dirty = false,
  stale = false,
  failed = false,
  serial = 0;
const figure = {
  "الجهاز العصبي": [
    "تركيب الخلية العصبية",
    "neuron",
    ["الزوائد الشجرية", "جسم الخلية", "المحور والميلين"],
  ],
  "ترشيد المياه": [
    "ترشيد المياه",
    "water",
    ["مصدر المياه", "استخدام كفء", "توفير المياه"],
  ],
  "الطاقة الشمسية": [
    "تحويل ضوء الشمس إلى كهرباء",
    "solar",
    ["الشمس", "لوح شمسي", "كهرباء"],
  ],
  "Water Conservation": [
    "Water conservation",
    "water",
    ["Source", "Efficient use", "Save water"],
  ],
};
const examples = (id) =>
  id === "english"
    ? ["Water Conservation"]
    : id === "biology"
      ? ["الجهاز العصبي"]
      : id === "physics"
        ? ["الطاقة الشمسية"]
        : id === "science"
          ? ["ترشيد المياه", "الطاقة الشمسية"]
          : [];
function subjects(prefer) {
  const grade = +val("grade");
  $("track-label").hidden = grade < 11;
  if (grade < 11) $("track").value = "all";
  const available = dir.filter(
    (s) => s.grade === grade && inTrack(s, val("track")),
  );
  $("scope").hidden = grade !== 12 || val("track") === "science";
  $("scope").textContent =
    "رياضيات ١٢ أدبي معلّقة. الإحصاء مادة مستقلة من المذكرة، ورياضيات العلمي منفصلة.";
  choices(
    $("subject"),
    available.map((s) => [
      s.name +
        { literary: " · أدبي", science: " · علمي", common: "" }[track(s)],
      s.id,
    ]),
  );
  if (available.some((s) => s.id === prefer)) $("subject").value = prefer;
  lessons();
}
function resetSearch() {
  $("matches").hidden = true;
  $("matches").replaceChildren();
  $("find-topic").value = "";
}
$("find-topic").oninput = () => {
  const q = val("find-topic"),
    list = $("matches");
  list.hidden = !q;
  list.replaceChildren();
  if (!q) return;
  const hits = searchTopics(sub, q);
  if (!hits.length)
    list.textContent =
      q.length < 2
        ? "اكتب حرفين على الأقل."
        : "لم نجد تطابقًا في دروس هذه المادة وشروحها. جرّب كلمة أقصر أو اختر درسًا من القائمة.";
  for (const { t, which } of hits) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = t[0] + (which === "" ? "" : " · " + t[2][which][0]);
    b.onclick = () => {
      $("lesson").value = t[0];
      $("lesson").onchange();
      $("axis").value = which;
      update();
    };
    list.append(b);
  }
};
function lessons() {
  resetSearch();
  sub = dir.find((s) => s.id === val("subject") && s.grade === +val("grade"));
  en = ["english", "french"].includes(sub.id);
  const primary = sub.topics.find(
    (t) => matchesBook(sub, t) || material(sub, t).some((x) => x.page),
  );

  choices($("lesson"), [
    ...sub.topics.map(([t, , axes]) => [
      (axes.every((x) => x[1])
        ? "للاطلاع فقط · "
        : primary?.[0] === t
          ? "مرجع بالصفحة · "
          : "") + t,
      t,
    ]),
    ...examples(sub.id)
      .filter((x) => !sub.topics.some((t) => t[0] === x))
      .map((x) => ["مثال عام · " + x, x]),
    ...(sub.id === "french" ? [] : [["موضوع من اختياري", ""]]),
  ]);
  if (primary) $("lesson").value = primary[0];
  $("related").replaceChildren(
    ...[...sub.links, ["فهرس الفيديو", "/videos/"]].map(([t, url]) => {
      const a = document.createElement("a");
      a.textContent = t;
      a.href = url;
      return a;
    }),
  );
  $("edit").dir = en ? "ltr" : "rtl";
  $("topic").value = val("lesson");
  axes();
}
function currentLesson() {
  return sub.topics.find((x) => x[0] === val("lesson"));
}
function axes() {
  $("goal").value = "overview";
  $("task").value = "overview";
  const entries = currentLesson()?.[2] || [];
  choices($("axis"), [
    ["كل محاور الدرس", ""],
    ...entries.map(([title, held], i) => [
      (held ? "للاطلاع فقط · " : "") + title,
      String(i),
    ]),
  ]);
  $("axis-label").hidden = !entries.length;
}
function focusLesson() {
  const entry = currentLesson();
  if (!entry) return [];
  const e = entry[2];
  return val("axis") === "" ? e : [e[Number(val("axis"))]];
}
$("axis").onchange = update;
function intro() {
  const t = currentLesson(),
    src = material(sub, t, val("axis"));
  const book = matchesBook(sub, t);
  $("task-label").hidden = book || !t || !src.length;
  $("goal-label").hidden = !book || val("axis") !== "";
  if ($("goal-label").hidden) $("goal").value = "overview";
  $("create").disabled = !generationAllowed() || (!!t && !src.length);
  $("variant").disabled = !t;
  $("coverage").textContent = t
    ? src.length
      ? "الفصل الأول · " +
        nums(src.length) +
        " من المحاور المتاحة. " +
        (sub.grade === 12 &&
        ["biology", "physics", "chemistry"].includes(sub.id)
          ? "من شروح كويتي بوكس ومراجعاتها."
          : "من مذكرات كويتي بوكس ونماذجها، والمحتوى قيد المراجعة.") +
        " راجع النص مع كتابك قبل التسليم."
      : "هذا المحتوى معلّق. اختر درسًا أو محورًا متاحًا لتوليد المستند."
    : examples(sub.id).includes(val("topic"))
      ? "مثال عام مستقل عن فهرس الدروس."
      : "وضع كتابة يدوي. اختر درسًا من القائمة لتوليد النص من المنهج.";
  if (book) {
    const used = selectedAxes(src, +val("pages"), val("goal"), val("kind"));
    $("coverage").textContent =
      "من كتاب الأحياء ١٢ · الفصل الأول · ص " +
      folios(used).replace("–", " إلى ") +
      " المطبوعة (PDF " +
      folios(used, 4).replace("–", " إلى ") +
      "). صياغة تعليمية قيد المراجعة." +
      (+val("pages") > (val("axis") === "" ? 2 : 1)
        ? " ستُستخدم " +
          (val("axis") === "" ? "صفحتان" : "صفحة واحدة") +
          " فقط لتجنب التكرار."
        : "");
  }
  const locations = locators(sub, t, src);
  $("evidence").hidden = !locations.length;
  $("locators").replaceChildren(
    ...locations.map((x) => {
      const p = document.createElement("p");
      p.textContent = x.title + " · " + x.source + " · صفحة الملف " + x.page;
      return p;
    }),
  );
  if (sub.units && src.length)
    $("coverage").textContent =
      "الأدبي · الفصل الأول · " +
      (sub.origin === "memo"
        ? "من مذكرة كويتي بوكس."
        : "بناء على الكتاب وتمارينه المحلولة.") +
      " وحدة منتقاة، قيد المراجعة.";
  else if (t && t[0] === sub.activity?.title)
    $("coverage").textContent =
      "نشاط من الكتاب · صفحة الملف " +
      sub.activity.page +
      " · صياغة تعليمية قيد المراجعة.";
  else if (!book && locations.some((x) => x.direct)) {
    const x = locations.find((x) => x.direct);
    $("coverage").textContent +=
      " " + x.source + " · صفحة الملف " + x.page + ".";
  }
  if (t && src.length && focusLesson().some((x) => x[1]))
    $("coverage").textContent += " استُبعدت المحاور المعلّقة.";
}
function update() {
  if ($("topic").value !== activeTopic || sub !== activeSubject) {
    custom = null;
    $("caption").value = "";
    $("upload").value = "";
    picture = null;
    serial++;
  }
  stale = true;
  $("edit").disabled = true;
  $("edit").hidden = true;
  intro();
  paint();
}
$("track").onchange = $("grade").onchange = () => {
  subjects(val("subject"));
  update();
};
$("subject").onchange = () => {
  lessons();
  update();
};
$("lesson").onchange = () => {
  resetSearch();
  $("topic").value = val("lesson");
  axes();
  update();
};
for (const id of [
  "topic",
  "notes",
  "sources",
  "kind",
  "pages",
  "variant",
  "goal",
  "task",
])
  $(id).oninput = update;
const title = () =>
  sub.id === "french"
    ? { report: "Rapport", research: "Recherche", project: "Projet" }[
        val("kind")
      ] + " de français"
    : en
      ? "English " +
        { report: "Report", research: "Research Paper", project: "Project" }[
          val("kind")
        ]
      : { report: "تقرير", research: "بحث", project: "مشروع" }[val("kind")] +
        " عن مادة " +
        sub.name;
let previous = "",
  activeTopic,
  activeSubject;
function setDraft(data) {
  generated = data;
  const render = ([h, b]) => (h ? "# " + h + "\n" : "") + b;
  if (data.pageGroups) {
    $("edit").value = data.pageGroups
      .map((group) => group.map(render).join("\n\n"))
      .join("\n---\n");
    return;
  }
  const weight = ([h, b]) =>
    (h ? 1.4 : 0) +
    b.split("\n").reduce((n, v) => n + Math.ceil(v.length / (en ? 70 : 72)), 0);
  const blocks = data.blocks;
  const total = blocks.reduce((n, b) => n + weight(b), 0);
  // Keep the conclusion and bibliography together with at least one body paragraph.
  const pages = Math.min(
    data.count,
    Math.max(1, Math.ceil(total / 14)),
    Math.max(1, blocks.length - 2),
  );
  const groups = [[]];
  let current = 0,
    rest = total;
  for (let j = 0; j < blocks.length; j++) {
    const w = weight(blocks[j]);
    let left = pages - groups.length;
    if (
      left > 0 &&
      j > 0 &&
      j < blocks.length - 2 &&
      (current + w * 0.55 > rest / (left + 1) || blocks.length - j <= left + 2)
    ) {
      groups.push([]);
      rest -= current;
      current = 0;
    }
    groups.at(-1).push(render(blocks[j]));
    current += w;
  }
  $("edit").value = groups.map((group) => group.join("\n\n")).join("\n---\n");
}
function make(userInitiated = false) {
  if (!generationAllowed()) return say("التوليد لهذا المحتوى متوقف من الإدارة.");
  const t = val("topic");
  if (!t) {
    $("topic").focus();
    return say("اكتب عنوان الموضوع.");
  }
  if (dirty && !confirm("استبدال تعديلاتك في المسودة الحالية؟")) return;
  const op = userInitiated ? newOp() : undefined;
  if (userInitiated) {
    sourceKind = currentLesson() ? "knowledge" : examples(sub.id).includes(t) ? "template" : "unsupported";
    trackLab("generation_requested", { op, sourceKind });
    if (initiatedDraft) trackLab("regeneration", { op: newOp() });
  }
  const entry = currentLesson();
  if (entry) {
    const data = compose({
      s: sub,
      t: entry,
      which: val("axis"),
      kind: val("kind"),
      count: +val("pages"),
      variant: +val("variant"),
      focus: matchesBook(sub, entry) ? val("goal") : val("task"),
      notes: val("notes"),
      sources: val("sources"),
    });
    if (!data) {
      if (userInitiated)
        trackLab("generation_failure", {
          op: newOp(),
          failureKind: "missing_source",
          sourceKind: "unsupported",
        });
      intro();
      return;
    }
    draftId = newOp();
    sourceKind = "knowledge";
    initiatedDraft = userInitiated;
    if (userInitiated)
      trackLab("generation_success", {
        op: newOp(),
        draft: draftId,
        sourceKind: "knowledge",
        hasDefaultImage: !custom,
      });
    activeTopic = t;
    activeSubject = sub;
    previous = "";
    dirty = stale = false;
    pg = 0;
    setDraft(data);
    intro();
    refreshImage();
    return;
  }
  generated = null;
  density = 1;
  const sample = examples(sub.id).includes(t),
    ex = sample && !en ? samples[t] : null;
  const project = val("kind") === "project",
    research = val("kind") === "research";
  const h = ex ? headings[t] : [],
    parts = [];
  const add = (key, text) => parts.push("# " + key + "\n" + text);
  if (ex) {
    if (project) {
      add("هدف المشروع", ex.goal);
      add("الأدوات", ex.tools);
      add("خطوات التنفيذ", ex.steps);
      add("النتائج المتوقعة", ex.result);
    } else {
      if (research)
        add("سؤال البحث", "كيف يمكن تفسير " + t + " من خلال مثال عملي؟");
      [ex.intro, ex.body, ex.detail].forEach((s, i) => add(h[i], s));
    }
  } else if (sample && en) {
    if (project) {
      add(
        "Project aim",
        "Explore how a change in daily habits can reduce water waste.",
      );
      add(
        "Procedure",
        "Measure the water used in a safe daily activity with a measuring container. Repeat with one change and compare your measurements.",
      );
      add(
        "Observations",
        "Record the actual volumes here and explain any difference.",
      );
    } else {
      add(
        research ? "Research question" : "Introduction",
        research
          ? "How can a family reduce water waste at home?"
          : "Water conservation means using water efficiently without giving up essential needs.",
      );
      add(
        "Practical steps",
        "Turn off the tap while brushing your teeth. Check for leaks and report them.",
      );
      add(
        "Measuring progress",
        "Record water use before and after a change. Compare activities over equal periods of time.",
      );
    }
  } else {
    const prompts = en
      ? project
        ? ["Project aim", "Materials and method", "Record your observations"]
        : research
          ? ["Research question", "Evidence", "Analysis"]
          : ["Introduction", "Main points", "Example"]
      : project
        ? [
            "هدف المشروع",
            "الأدوات وخطوات التنفيذ",
            "الملاحظات والنتائج الفعلية",
          ]
        : research
          ? ["سؤال البحث", "الأدلة", "تحليل الأدلة"]
          : ["مقدمة", "الأفكار الرئيسة", "مثال تطبيقي"];
    const lines = val("notes").split(/\n+/).filter(Boolean);
    const facts = sub.topics.find((x) => x[0] === t)?.[1] || [];
    const focus = focusLesson()
      .filter((x) => !x[1])
      .map((x) => x[0]);
    const selected = val("axis") !== "" && focus.length === 1 ? focus[0] : "";
    const labels =
      project || research || focus.length < 2
        ? prompts
        : focus.slice(
            0,
            Math.min(focus.length, Math.max(3, +val("pages") * 2)),
          );
    const guides = en
      ? project
        ? [
            "Choose a goal for",
            "Describe the procedure for",
            "Record your actual observations about",
          ]
        : research
          ? [
              "State a question about",
              "Identify evidence for",
              "Explain the evidence for",
            ]
          : ["Introduce", "Explain", "Give an example of"]
      : project
        ? [
            "حدّد هدفًا يتعلق بمحور",
            "اكتب كيف ستنفذ النشاط حول",
            "سجّل ملاحظاتك الفعلية عن",
          ]
        : research
          ? ["اطرح سؤالًا عن", "أضف دليلًا موثوقًا عن", "حلّل الدليل المرتبط بمحور"]
          : ["عرّف", "اشرح", "أضف مثالًا يوضح"];

    labels.forEach((p, i) => {
      const axis = selected || focus[i % focus.length] || t;
      const prefix =
        labels === prompts
          ? guides[i]
          : en
            ? "Write a paragraph about"
            : "اكتب فقرة عن";
      add(
        p,
        lines[i] ||
          facts[i] ||
          (labels === prompts
            ? "[" + prefix + " " + axis + "]"
            : en
              ? "[Explain this idea and give an example]"
              : "[اشرح الفكرة وأضف مثالًا عليها]"),
      );
    });
    if (lines.length > labels.length)
      add(
        en ? "Further notes" : "تفاصيل إضافية",
        lines.slice(labels.length).join("\n"),
      );
  }
  if (sample && val("notes")) add(en ? "My notes" : "ملاحظاتي", val("notes"));
  const end = [
    "# " +
      (en ? "Conclusion" : "الخاتمة") +
      "\n" +
      (ex
        ? ex.conclusion
        : sample
          ? "Small changes in daily habits can help conserve water."
          : en
            ? "[Summarize what you learned]"
            : "[لخّص ما توصلت إليه]"),
    "# " +
      (en ? "References" : "المراجع") +
      "\n" +
      ([
        sample
          ? en
            ? "EPA, WaterSense — Start Saving. https://www.epa.gov/watersense/start-saving"
            : sourceMap[t]
          : "",
        val("sources"),
      ]
        .filter(Boolean)
        .join("\n") ||
        (en ? "[List the sources you used]" : "[أدرج المراجع التي استخدمتها]")),
  ];
  const count = +val("pages"),
    groups = Array.from({ length: count }, () => []);
  parts.forEach((p, i) =>
    groups[Math.floor((i * count) / (parts.length + 1))].push(p),
  );
  groups.at(-1).push(...end);
  activeTopic = t;
  activeSubject = sub;
  previous = "";
  $("edit").value = groups
    .map(
      (a, i) =>
        a.join("\n\n") ||
        (en
          ? "# Section " + (i + 1) + "\n[Add your own work here]"
          : "# المحور " + nums(i + 1) + "\n[أضف أفكارك هنا]"),
    )
    .join("\n---\n");
  pg = 0;
  dirty = stale = false;
  draftId = newOp();
  initiatedDraft = userInitiated && sample;
  if (userInitiated) {
    if (sample) trackLab("generation_success", {
      op,
      draft: draftId,
      sourceKind: "template",
      hasDefaultImage: !custom,
    });
    else trackLab("generation_failure", {
      op,
      failureKind: "missing_source",
      sourceKind: "unsupported",
    });
  }
  intro();
  refreshImage();
}
function frame(p) {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 380;
  const ratio = Math.min(c.width / p.width, c.height / p.height),
    w = ratio * p.width,
    h = ratio * p.height;
  c.getContext("2d").drawImage(p, (960 - w) / 2, (380 - h) / 2, w, h);
  return c;
}
async function refreshImage() {
  const run = ++serial;
  picture = custom || (generated && diagram(generated, en));
  const spec = examples(sub.id).includes(val("topic")) && figure[val("topic")];
  if (!custom && !generated && spec) {
    const svg = art({ en }, spec);
    svg.setAttribute("width", "960");
    svg.setAttribute("height", "380");
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    try {
      await img.decode();
      if (run !== serial) return;
      picture = frame(img);
    } catch {
      if (run !== serial) return;
      picture = null;
    }
  }
  paint();
}
$("upload").onchange = async () => {
  const f = $("upload").files[0];
  if (!f) return;
  const run = ++serial;
  try {
    if (f.size > 5242880) throw Error();
    const b = new Uint8Array(await f.slice(0, 12).arrayBuffer());
    if (
      !{
        "image/png": b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71,
        "image/jpeg": b[0] === 255 && b[1] === 216 && b[2] === 255,
        "image/webp": String.fromCharCode(...b.slice(8)) === "WEBP",
      }[f.type]
    )
      throw Error();
    const bm = await createImageBitmap(f);
    if (bm.height * bm.width > 20000000) {
      bm.close();
      throw Error();
    }
    if (run !== serial) {
      bm.close();
      return;
    }
    custom = frame(bm);
    bm.close();
    trackLab("image_replaced", { op: newOp(), draft: draftId });
    refreshImage();
  } catch {
    say("لم تُقبل الصورة. اختر صورة PNG أو JPEG أو WebP سليمة حتى ٥ ميغابايت.");
  }
};
$("clear").onclick = () => {
  custom = null;
  $("upload").value = "";
  refreshImage();
};
function assemble() {
  const meta = [
    val("pupil"),
    val("group")
      ? !en && /^[0-9٠-٩۰-۹ ]+[/–-][0-9٠-٩۰-۹ ]+$/.test(val("group"))
        ? "\u2066" + val("group") + "\u2069"
        : val("group")
      : en
        ? (sub.id === "french" ? "Classe " : "Grade ") + sub.grade
        : "الصف " + nums(sub.grade),
  ]
    .filter(Boolean)
    .join("   ·   ");
  const head = [
    { text: title(), center: true, heading: true },
    {
      text:
        val("topic") +
        (val("axis") && focusLesson()[0] && !focusLesson()[0][1]
          ? " · " + focusLesson()[0][0]
          : ""),
      center: true,
      heading: true,
    },
    { text: meta, center: true },
  ];
  rows = $("edit")
    .value.split(/^---\s*$/m)
    .map((s) =>
      s
        .split("\n")
        .filter((t) => t.trim())
        .map((t) => ({
          text: t.replace(/^#\s*/, ""),
          heading: t.startsWith("#"),
        })),
    );
  if (picture)
    rows[0].splice(
      rows[0][0]?.heading ? Math.min(2, rows[0].length) : 1,
      0,
      { image: true },
      ...(val("caption") ? [{ text: val("caption"), center: true }] : []),
    );
  if ($("cover").checked) rows.unshift(head);
  else rows[0].unshift(...head);
}
function draw(i, c = document.createElement("canvas"), print = false) {
  const lines = [];
  const write = (text, x, y) => {
    if (!print) {
      ctx.fillText(text, x, y);
      return;
    }
    lines.push({
      text,
      x,
      y,
      align: ctx.textAlign,
      color: ctx.fillStyle,
      font: ctx.font,
      direction: ctx.direction,
    });
  };

  c.width = 1240;
  c.height = 1754;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);
  const a = val("accent"),
    layout = $("layout").selectedIndex,
    cover = $("cover").checked && i === 0;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 620, 877);
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 620, layout === 2 ? 5 : 13);
  if (layout === 1) {
    ctx.strokeStyle = a;
    ctx.strokeRect(21, 26, 578, 825);
  }
  if (layout === 4) {
    ctx.fillStyle = "#f6ca74";
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.direction = en ? "ltr" : "rtl";
  ctx.textBaseline = "top";
  let y = cover ? 300 : 44;
  for (const row of rows[i]) {
    if (row.image) {
      const w = (generated && !custom ? 408 : 324) * Number(val("scale"));
      const h = (w * picture.height) / picture.width;
      ctx.drawImage(picture, 310 - w / 2, y, w, h);
      y += h + 11;
      if (y > 821) {
        failed = true;
        break;
      }
      continue;
    }
    ctx.direction = en || /^https?:/.test(row.text) ? "ltr" : "rtl";
    const size =
        (/^https?:/.test(row.text)
          ? 12
          : cover
            ? 27
            : row.center
              ? row.heading
                ? 21
                : 15
              : row.heading
                ? 18
                : 16) * (cover ? 1 : density),
      line = size * (density < 0.93 ? 1.39 : 1.5);
    ctx.font =
      (row.heading ? "700 " : "400 ") + size + "px Plex, Arial, sans-serif";
    ctx.textAlign = row.center ? "center" : en ? "left" : "right";
    const x = row.center ? 310 : en ? 53 : 567;
    let str = "";
    const put = () => {
      if (!str) return;
      if (row.heading && layout === 3) {
        ctx.fillStyle = a + "11";
        ctx.fillRect(43, y - 2, 534, line);
      }
      ctx.fillStyle = row.heading ? a : "#142d35";
      write(str.trim(), x, y);
      y += line;
      str = "";
    };
    for (const w of row.text.split(/\s+/)) {
      if (ctx.measureText(str + w).width > 512) put();
      if (ctx.measureText(w).width > 512) {
        for (const ch of w) {
          if (ctx.measureText(str + ch).width > 512) put();
          str += ch;
        }
        str += " ";
      } else str += w + " ";
    }
    put();
    y += (row.heading ? 3 : 8) * density;
    if (y > 821) {
      failed = true;
      break;
    }
  }
  ctx.textAlign = "center";
  ctx.fillStyle = a;
  ctx.font = "14px Plex, sans-serif";
  ctx.fillRect(48, 828, 524, 1);
  write(
    en ? i + 1 + " / " + rows.length : nums(i + 1) + " من " + nums(rows.length),
    310,
    837,
  );
  if (print) {
    const ns = "http://www.w3.org/2000/svg";
    const el = (tag, attrs) => {
      const e = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      return e;
    };
    const page = el("svg", { viewBox: "0 0 620 877" });
    page.append(
      el("image", { href: c.toDataURL("image/png"), width: 620, height: 877 }),
    );
    for (const l of lines) {
      const size = Number(l.font.match(/([0-9.]+)px/)[1]);
      const anchor =
        l.align === "center"
          ? "middle"
          : (l.align === "right") === (l.direction === "rtl")
            ? "start"
            : "end";
      const t = el("text", {
        x: l.x,
        y: l.y + size,
        fill: l.color,
        direction: l.direction,
        "font-family": "Plex, Arial, sans-serif",
        "font-size": size,
        "font-weight": /bold|700/.test(l.font) ? 700 : 400,
        "text-anchor": anchor,
      });
      t.textContent = l.text;
      page.append(t);
    }
    return page;
  }
  return c;
}
function paint() {
  $("edit").disabled = stale;
  $("edit").hidden = stale;
  assemble();
  pg = Math.max(0, Math.min(pg, rows.length - 1));
  failed = false;
  const bad =
    rows.some((r) => !r.length) ||
    rows.length > 11 ||
    rows.length > +val("pages") + Number($("cover").checked);
  density = 1;
  if (!bad && !stale) {
    const scratch = document.createElement("canvas");
    for (const step of generated ? [1, 0.94, 0.9, 0.85, 0.8, 0.76] : [1]) {
      density = step;
      failed = false;
      for (let i = 0; i < rows.length && !failed; i++)
        draw(i, i === pg ? $("preview") : scratch);
      if (!failed) break;
    }
    if (
      failed &&
      generated &&
      !dirty &&
      !val("notes") &&
      !val("sources") &&
      !generated.pageGroups &&
      generated.optional.length > 1
    ) {
      setDraft(generated.shorter());
      picture = custom || diagram(generated, en);
      return paint();
    }
  } else if (stale) {
    const c = $("preview");
    c.width = 620;
    c.height = 355;
    const g = c.getContext("2d");
    g.fillStyle = "#f2f8f5";
    g.fillRect(0, 0, 620, 355);
    g.textAlign = "center";
    g.fillStyle = "#08665a";
    g.font = "bold 22px Plex, Arial";
    g.fillText(val("topic"), 310, 150, 545);
    g.font = "18px Plex, Arial";
    g.fillText(
      $("create").disabled ? "المحور معلّق" : "اضغط على توليد المستند لعرض النص",
      310,
      202,
    );
  } else draw(pg, $("preview"));
  $("rewrite").hidden = stale || !generated;
  $("rewrite").textContent = matchesBook(sub, currentLesson())
    ? "صياغة أخرى للفقرة"
    : "تغيير عرض الفقرة";
  $("undo").disabled = !previous || stale;
  $("add").disabled = stale;
  $("prev").disabled = !pg;
  $("next").disabled = pg === rows.length - 1;
  $("position").textContent = nums(pg + 1) + " من " + nums(rows.length);
  for (const k of ["pdf", "word", "print", "copy"])
    $(k).disabled = !settings.lab || !settings.export || !generationAllowed() || stale || bad || failed || !val("edit");
  say(
    stale
      ? $("create").disabled
        ? "اختر محورًا متاحًا."
        : "اضغط «توليد المستند» لتطبيق إعداداتك."
      : bad
        ? "تحقق من الفواصل الفارغة أو تجاوز العدد المحدد للصفحات."
        : failed
          ? "النص يتجاوز حدود الصفحة. اختصره أو وزّعه على صفحات أكثر قبل التنزيل."
          : !generated && /\[[^\]]+\]/.test(val("edit"))
            ? "المسودة فيها حقول بين قوسين. أكملها بنصك قبل التسليم."
            : generated &&
                +val("pages") > rows.length - Number($("cover").checked)
              ? "اكتمل المحتوى في عدد صفحات أقل من الحد المختار. يمكنك إضافة ملاحظاتك دون تكرار النص."
              : "راجع النص والمراجع. يظهر ملف PDF كما في المعاينة، وقد يختلف تنسيق Word.",
  );
}
$("prev").onclick = () => {
  pg--;
  paint();
};
$("next").onclick = () => {
  pg++;
  paint();
};
$("edit").oninput = () => {
  dirty = true;
  paint();
};
for (const k of ["pupil", "group", "layout", "accent", "cover"])
  $(k).oninput = paint;
$("caption").oninput = paint;
$("scale").oninput = paint;
function save(blob, ext) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "kuwaiti-books-" + val("kind") + "." + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function exportFile(format, produce) {
  if (!settings.lab || !settings.export || !generationAllowed()) return say("التصدير غير متاح حاليًا.");
  const op = newOp();
  trackLab("export_requested", { op, format, draft: draftId });
  try {
    const blob = produce();
    if (!blob || !blob.size) throw Error();
    trackLab("export_ready", { op: newOp(), format, draft: draftId });
    save(blob, format === "pdf" ? "pdf" : "docx");
    trackLab("export_delivered", { op: newOp(), format, draft: draftId });
  } catch {
    trackLab("export_failure", {
      op: newOp(), format, draft: draftId, failureKind: "technical",
    });
    say("تعذّر إنشاء الملف. جرّب مرة أخرى.");
  }
}
$("pdf").onclick = () => exportFile("pdf", () => pdf(rows.length, draw));
$("word").onclick = () =>
  exportFile("docx", () =>
    word(
      rows,
      en,
      val("accent"),
      picture &&
        Uint8Array.from(atob(picture.toDataURL().split(",")[1]), (c) =>
          c.charCodeAt(0),
        ),
      picture && {
        width: Math.round(
          (generated && !custom ? 3900000 : 3100000) * Number(val("scale")),
        ),
        ratio: picture.height / picture.width,
      },
    ),
  );
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(
      rows
        .flat()
        .filter((x) => !x.image)
        .map((x) => x.text)
        .join("\n"),
    );
    say("تم نسخ النص.");
  } catch {
    $("edit").focus();
    $("edit").select();
    say("انسخ النص المحدد من حقل التحرير.");
  }
};
window.onbeforeprint = () => {
  if (!$("print").disabled)
    $("lab-print").replaceChildren(
      ...rows.map((_, i) => draw(i, document.createElement("canvas"), true)),
    );
};
window.onafterprint = () => $("lab-print").replaceChildren();
$("print").onclick = () => {
  if (!settings.lab || !settings.export || !generationAllowed()) return;
  trackLab("print_requested", { op: newOp(), draft: draftId });
  window.print();
};
$("add").onclick = () => {
  previous = $("edit").value;
  const section =
    sub.id === "french"
      ? "# Section supplémentaire\n[Votre texte]"
      : en
        ? "# New section\n[Write your paragraph]"
        : "# قسم جديد\n[اكتب فقرتك]";
  const pos = previous.lastIndexOf(en ? "# Conclusion" : "# الخاتمة");
  const at = pos < 0 ? previous.length : pos;
  $("edit").value =
    previous.slice(0, at) + "\n" + section + "\n\n" + previous.slice(at);
  $("edit").focus();
  $("edit").setSelectionRange(at + 1, at + 1 + section.length);
  dirty = true;
  paint();
};
$("rewrite").onclick = () => {
  const el = $("edit");
  const change = matchesBook(sub, currentLesson())
    ? rephrase(el.value, el.selectionStart, generated.axis)
    : restyle(el.value, el.selectionStart, generated, sub);
  if (!change)
    return say(
      "ضع المؤشر داخل فقرة شرح أصلية لها صياغة بديلة. تبقى تعديلاتك اليدوية محفوظة.",
    );
  previous = el.value;
  el.value = change.value;
  dirty = true;
  paint();
  el.focus();
  el.setSelectionRange(change.start, change.end);
};
$("undo").onclick = () => {
  if (!previous) return;
  [$("edit").value, previous] = [previous, $("edit").value];
  dirty = true;
  paint();
};
$("create").onclick = () => make(true);
window.addEventListener("focus", refreshSettings);
setInterval(() => { if (document.visibilityState === "visible") refreshSettings(); }, 60000);
for (const [id, rating] of [["rate-helpful", "helpful"], ["rate-unhelpful", "unhelpful"]]) {
  const btn = $(id);
  if (btn)
    btn.onclick = () => {
      if (!settings.lab || !settings.rating) return;
      const sending = trackLab("rating", {
        op: newOp(), draft: draftId, rating,
        ratingReason: val("rate-reason") || "",
      });
      if (!sending) return say("لم يُرسل التقييم وفق إعدادات الخصوصية.");
      sending.then(r=>say(r?.ok ? "شكرًا لتقييمك." : "تعذّر إرسال التقييم."));
    };
}
$("grade").value = "12";
subjects("biology");
$("lesson").value = "الجهاز العصبي المركزي";
$("topic").value = val("lesson");
axes();
if (generationAllowed()) make();
applySettings();
if (document.visibilityState === "visible")
  trackLab("lab_open", { op: newOp(), grade:0, subject:"", track:"", documentType:"", sourceKind:"", lessonId:"unknown", pages:0, templateId:"" });
document.fonts.ready.then(() => {
  if (generated && !custom) picture = diagram(generated, en);
  paint();
});
