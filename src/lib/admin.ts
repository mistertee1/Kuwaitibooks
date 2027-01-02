import { el } from "./local";
const roleNames: Record<string, string> = {
  owner: "المالك",
  analyst: "محلل • قراءة فقط",
  catalog: "إدارة الفهرس",
  publisher: "ناشر",
  reviewer: "مراجع",
  support: "الدعم",
};
const names: Record<string, string> = {
  search_entry: "زيارات واردة من البحث",
  search_visible_read: "زيارات بحث ظهرت فيها صفحة من المذكرة",
  page_view: "مشاهدات الصفحات",
  book_open: "فتح كتاب أو مذكرة",
  preview_started: "استجابات بدء المعاينة",
  preview_error: "تعذّر القراءة",
  download_failed: "تعذّر إرسال ملف التنزيل",
  download_requested: "طلبات التنزيل",
  download_response_success: "استجابات التنزيل",
  search_zero_results: "بحث بلا نتائج",
};
const notice = el("notice");
async function api(path: string, body?: object, signal?: AbortSignal) {
  const r = await fetch(
    "/api/v1/admin/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal,
        }
      : { signal },
  );
  if (!r.ok) throw Error();
  return r.json();
}
const maybe = (id: string) => document.getElementById(id);
const pct = (v: number | null | undefined) =>
  v === null || v === undefined
    ? "—"
    : v.toLocaleString("ar-KW", { style: "percent", maximumFractionDigits: 1 });
const failed = () => {
  notice.textContent =
    "تعذّر إتمام العملية. تحقق من الصلاحيات والبيانات وأعد المحاولة.";
};
function text(parent: HTMLElement, tag: string, value: string) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}
let latestStats = 0;
let statsAbort: AbortController | undefined;
function periodParams() {
  const form = el<HTMLFormElement>("period"),
    p = new URLSearchParams();
  new FormData(form).forEach((v, k) => {
    if (v) p.set(k, String(v));
  });
  if (!p.has("period")) p.set("period", "today");
  if (p.get("period") !== "custom") {
    p.delete("from");
    p.delete("to");
  }
  return p;
}
async function stats() {
  const request = ++latestStats;
  statsAbort?.abort();
  statsAbort = new AbortController();
  const form = el<HTMLFormElement>("period"),
    p = periodParams();
  const out = el("events"),
    cards = el("stats");
  for (const id of ["daily", "hourly", "hourly-note", "period-meta"])
    maybe(id)?.replaceChildren();
  maybe("csv")?.removeAttribute("href");
  out.replaceChildren();
  cards.replaceChildren();
  el("ranking").replaceChildren();
  el("rank-table").hidden = true;
  el("no-ranks").hidden = true;
  notice.textContent = "جارٍ تحديث الإحصاءات…";
  const result = await api(
    "analytics?" + p,
    undefined,
    statsAbort.signal,
  ).catch(() => {
    if (request === latestStats) failed();
  });
  if (request !== latestStats || !result) return;
  const { rows, from, to, ranking } = result;
  el("no-ranks").hidden = !!ranking.length;
  el("rank-table").hidden = !ranking.length;
  for (const r of ranking) {
    const tr = text(el("ranking"), "tr", "");
    for (const v of [
      r.title,
      r.grade,
      r.version,
      r.opens,
      r.reads,
      r.downloads,
    ])
      text(tr, "td", String(v));
  }
  form.querySelector<HTMLInputElement>("[name=from]")!.value = from;
  form.querySelector<HTMLInputElement>("[name=to]")!.value = to;
  const meta = maybe("period-meta");
  if (meta)
    meta.textContent =
      "الفترة " +
      from +
      " — " +
      to +
      " · " +
      (result.timezone || "Asia/Kuwait") +
      (result.period === "today"
        ? " · منذ بداية اليوم حتى " + (result.clock || "") + " بتوقيت الكويت"
        : "") +
      (result.includesToday ? " · تشمل اليوم الجاري" : "") +
      " · آخر تحديث " +
      new Date().toLocaleTimeString("ar-KW");
  const csv = maybe("csv") as HTMLAnchorElement | null;
  if (csv) csv.href = "/api/v1/admin/analytics/export.csv?" + p;
  if (meta && result.legacyNote && from <= result.methodologySince)
    meta.textContent += " · " + result.legacyNote;
  if (meta && result.daily?.some((d: any) => d.unavailable))
    meta.textContent += " · بعض الأيام خارج نطاق القياس";
  renderDaily(result);
  renderHourly(result);
  for (const ev of [
    "book_open",
    "preview_started",
    "download_requested",
    "download_response_success",
  ]) {
    const card = text(cards, "div", names[ev]);
    text(
      card,
      "strong",
      result.daily?.every((d: any) => d.unavailable)
        ? "غير متاح"
        : String(
            rows.find((r: { event: string }) => r.event === ev)?.current ??
              (result.unlinked ? "—" : 0),
          ),
    );
  }
  // Search visits are site-wide. Do not display a site rate against a filtered denominator.
  if (
    !result.unlinked &&
    !["grade", "subject", "track", "semester"].some((k) => p.has(k))
  ) {
    const count = (name: string) =>
      Number(
        rows.find((r: { event: string }) => r.event === name)?.current ?? 0,
      );
    const entries = count("search_entry");
    const reads = count("search_visible_read");
    const card = text(cards, "div", "بدء القراءة من البحث");
    text(
      card,
      "strong",
      entries > 0 && reads >= 0 && reads <= entries
        ? (reads / entries).toLocaleString("ar-KW", {
            style: "percent",
            maximumFractionDigits: 1,
          })
        : "—",
    );
    text(
      card,
      "small",
      entries
        ? "ظهرت صفحة خلال ٣٠ دقيقة من الوصول"
        : "لا توجد زيارات بحث مقاسة في الفترة",
    );
  }
  for (const r of rows) {
    const tr = text(out, "tr", "");
    for (const val of [
      names[r.event] || r.event,
      r.current,
      r.previous ?? "—",
      r.diff === null || r.diff === undefined
        ? "—"
        : (r.diff > 0 ? "+" : "") + r.diff + " (" + pct(r.percent) + ")",
    ])
      text(tr, "td", String(val));
  }
  notice.textContent = result.unlinked
    ? "لم يُربط عداد موقع الطلاب. المعروض يخص السجل المحلي للإدارة فقط."
    : rows.length
      ? "عدادات مجمعة حسب اليوم، بدون معرف للطالب."
      : "ما في بيانات مسجلة لهالفترة.";
}
function renderDaily(result: any) {
  const body = maybe("daily");
  if (!body) return;
  body.replaceChildren();
  for (const d of result.daily || []) {
    const tr = text(body, "tr", "");
    const cell = (v: any) =>
      text(tr, "td", d.unavailable ? "غير متاح" : String(v ?? 0));
    text(tr, "td", d.day);
    cell(d.page_view);
    cell(d.book_open);
    cell(d.preview_started);
    cell(d.download_response_success);
  }
}
function renderHourly(result: any) {
  const box = maybe("hourly"),
    note = maybe("hourly-note");
  if (!box || !note) return;
  box.replaceChildren();
  const hourly = result.hourly;
  if (!hourly || hourly.available === false) {
    note.textContent = "البيانات الساعية غير متاحة لهذه الفترة بعد.";
    return;
  }
  const total = (key: string, finishedOnly = false) =>
    hourly.hours.reduce(
      (n: number, h: any) =>
        n +
        (h.started &&
        (!finishedOnly ||
          result.to !== result.today ||
          h.hour < Number(result.clock.slice(0, 2)))
          ? h[key] || 0
          : 0),
      0,
    );
  note.textContent =
    result.to +
    " · مشاهدات مؤهلة " +
    total("page_view_qualified") +
    " · آلية " +
    total("page_view_automated") +
    " · غير مصنفة " +
    total("page_view_unclassified");
  if (
    hourly.sameHoursPreviousAvailable &&
    (result.to !== result.today || Number(result.clock.slice(0, 2)) > 0)
  )
    note.textContent +=
      " · الساعات المكتملة " +
      total("page_view_qualified", true) +
      " مقابل " +
      total("prev_page_view_qualified", true) +
      " في اليوم السابق";
  else note.textContent += " · لا تتوفر مقارنة لساعات مكتملة متكافئة";
  const values = hourly.hours.map((h: any) => h.page_view_qualified || 0);
  const max = Math.max(1, ...values);
  hourly.hours.forEach((h: any, i: number) => {
    const bar = text(box, "div", "");
    bar.className = "hour";
    bar.title =
      String(h.hour).padStart(2, "0") +
      ":00 · " +
      (h.started ? values[i] : "لم تبدأ");
    const fill = text(bar, "span", "");
    fill.style.height = h.started
      ? Math.max(2, (values[i] / max) * 100) + "%"
      : "0";
    text(bar, "small", String(h.hour));
  });
}
const labNames: Record<string, string> = {
  lab_open: "فتح المختبر",
  generation_requested: "طلبات التوليد",
  generation_success: "توليد ناجح",
  generated_report: "تقارير مولدة",
  generated_project: "مشاريع مولدة",
  generated_research: "بحوث مولدة",
  regeneration: "إعادة التوليد",
  generation_failure: "فشل التوليد",
  generated_local: "من قاعدة المعرفة/المحلي",
  generated_ai: "باستخدام الذكاء الاصطناعي",
  export_requested: "طلبات التصدير",
  export_ready: "ملفات جاهزة",
  export_delivered: "تسليم للتنزيل",
  export_failure: "فشل التصدير",
  print_requested: "طلبات الطباعة",
  image_replaced: "استبدال الصورة",
  rating: "التقييمات",
};
let latestLab = 0;
async function labStats() {
  const box = maybe("lab-cards");
  if (!box) return;
  const request = ++latestLab;
  const p = periodParams();
  const form = maybe("lab-period") as HTMLFormElement | null;
  if (form)
    new FormData(form).forEach((v, k) => {
      if (v) p.set(k, String(v));
    });
  box.replaceChildren();
  maybe("lab-tables")?.replaceChildren();
  text(box, "p", "جارٍ تحديث إحصاءات المختبر…");
  const csv = maybe("lab-csv") as HTMLAnchorElement | null;
  if (csv) csv.href = "/api/v1/admin/lab/export.csv?" + p;
  const result = await api("lab/analytics?" + p).catch(() => null);
  if (request !== latestLab) return;
  box.replaceChildren();
  const tables = maybe("lab-tables");
  if (tables) tables.replaceChildren();
  if (!result || result.available === false) {
    text(box, "p", "بيانات المختبر غير متاحة لهذه الفترة.");
    return;
  }
  const t = result.totals || {};
  if (tables)
    text(
      tables,
      "p",
      result.period.from +
        " — " +
        result.period.to +
        " · بتوقيت الكويت · إنشاء ملف لا يثبت حفظه على الجهاز",
    );
  for (const format of ["pdf", "docx"]) {
    const card = text(box, "div", "ملفات جاهزة " + format.toUpperCase());
    const count = (result.byFormat || []).find(
      (r: any) => r.format === format && r.metric === "export_ready",
    )?.total;
    text(
      card,
      "strong",
      p.has("format") && p.get("format") !== format ? "—" : String(count ?? 0),
    );
  }
  if (!result.globalDetails)
    text(
      box,
      "p",
      "تفاصيل الدروس والتصاميم والتقييمات العامة لا تدعم هذه الفلاتر.",
    );
  for (const key of Object.keys(labNames)) {
    const card = text(box, "div", labNames[key]);
    const outsideFormat =
      p.has("format") &&
      ![
        "export_ready",
        "export_requested",
        "export_delivered",
        "export_failure",
      ].includes(key);
    text(card, "strong", outsideFormat ? "—" : String(t[key] ?? 0));
  }
  const rates = text(box, "div", "معدلات");
  text(rates, "strong", pct(result.rates?.generationSuccess));
  text(
    rates,
    "small",
    "نجاح التوليد · تحويل للتصدير (cohort) " +
      pct(result.rates?.exportConversionCohort) +
      " · استبدال الصورة " +
      pct(result.rates?.imageReplacement) +
      " · محلي " +
      pct(result.rates?.localShare),
  );
  if (tables) {
    const section = (title: string, rows: string[][]) => {
      if (!rows.length) return;
      text(tables, "h3", title);
      const table = text(tables, "table", "");
      for (const row of rows) {
        const tr = text(table, "tr", "");
        row.forEach((v) => text(tr, "td", v));
      }
    };
    section("النشاط اليومي للمختبر", [
      ["اليوم", "التقارير", "المشاريع", "البحوث", "الملفات الجاهزة"],
      ...result.daily.map((d: any) => [
        d.day,
        ...[
          "generated_report",
          "generated_project",
          "generated_research",
          "export_ready",
        ].map((k) =>
          d.unavailable || (p.has("format") && k !== "export_ready")
            ? "—"
            : String(d[k] ?? 0),
        ),
      ]),
    ]);
    section(
      "حسب الصف",
      (result.byGrade || [])
        .filter((r: any) => r.metric === "generation_success")
        .map((r: any) => ["الصف " + r.grade, String(r.total)]),
    );
    section(
      "أكثر المواد توليدًا",
      (result.bySubject || [])
        .filter((r: any) => r.metric === "generation_success")
        .slice(0, 10)
        .map((r: any) => [
          Array.from(
            el("period").querySelectorAll<HTMLOptionElement>(
              "[name=subject] option",
            ),
          ).find((o) => o.value === r.subject)?.textContent || r.subject,
          String(r.total),
        ]),
    );
    section(
      "أكثر الدروس طلبًا / نواقص",
      (result.topics || [])
        .filter((r: any) => r.metric === "generation_requested")
        .slice(0, 10)
        .map((r: any) => [r.title || r.lesson_id, String(r.total)]),
    );
    section(
      "الجودة والفشل والتقييم",
      (result.quality || []).map((r: any) => [
        r.category,
        r.result,
        String(r.total),
      ]),
    );
    section(
      "التصاميم والصفحات",
      (result.designs || [])
        .filter((r: any) => r.metric === "generation_success")
        .map((r: any) => [
          r.template_id || "—",
          r.pages_bucket || "—",
          String(r.total),
        ]),
    );
  }
}
async function knowledgeStats(canReview = false) {
  const body = maybe("knowledge-body");
  if (!body) return;
  const r = await api("lab/knowledge").catch(() => null);
  body.replaceChildren();
  if (!r) return text(body, "p", "غير متاح");
  text(
    body,
    "p",
    "مواد " +
      r.subjects +
      " · دروس " +
      r.lessons +
      " · محاور " +
      r.axes +
      " · محاور موقوفة " +
      r.suspendedAxes +
      " · معتمد نهائيًا " +
      r.finallyApproved +
      " · قوالب " +
      r.templates.length +
      " × ألوان = " +
      r.colorCombinations +
      " تركيبة",
  );
  text(body, "p", r.note);
  if (canReview && r.reviewTableAvailable) {
    const form = document.createElement("form");
    form.className = "filters";
    const pick = (title: string, options: string[][]) => {
      const label = text(form, "label", title);
      const field = document.createElement("select");
      label.append(field);
      for (const [v, name] of options) field.add(new Option(name, v));
      return field;
    };
    const states: Record<string, string> = {
      reviewing: "قيد المراجعة",
      partial: "جزئي",
      approved: "معتمد داخليًا",
      missing: "ناقص",
      suspended: "موقوف",
    };
    const source = pick(
      "المصدر",
      r.subjectRows.map((x: any) => [
        "g" + x.grade + "-" + x.subject,
        "الصف " + x.grade + " · " + x.name + " · " + states[x.state],
      ]),
    );
    const state = pick("حالة المراجعة", Object.entries(states));
    const label = text(form, "label", "الدليل أو سبب التغيير");
    const evidence = document.createElement("input");
    evidence.required = true;
    evidence.maxLength = 300;
    label.append(evidence);
    source.onchange = () => {
      state.value = r.subjectRows[source.selectedIndex].state;
      evidence.value = "";
    };
    state.value = r.subjectRows[0].state;
    const submit = document.createElement("button");
    submit.textContent = "حفظ المراجعة";
    form.append(submit);
    const message = text(form, "p", "");
    message.setAttribute("role", "status");
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!evidence.value.trim() || !confirm("حفظ حالة المصدر المحدد؟")) return;
      submit.disabled = true;
      try {
        await api("lab/review", {
          sourceId: source.value,
          state: state.value,
          evidence: evidence.value.trim(),
        });
        await knowledgeStats(true);
      } catch {
        message.textContent = "تعذّر الحفظ. راجع البيانات وأعد المحاولة.";
        submit.disabled = false;
      }
    };
    body.append(form);
  }
  const table = text(body, "table", "");
  for (const g of r.priorityGrades || []) {
    const tr = text(table, "tr", "");
    [
      "الصف " + g.grade,
      "مواد " + g.subjects,
      "دروس " + g.lessons,
      "محاور " + g.axes,
      "موقوف " + g.suspendedAxes,
    ].forEach((v) => text(tr, "td", v));
  }
}
async function healthStats(canEdit: boolean) {
  const body = maybe("health-body");
  if (!body) return;
  const r = await api("lab/health").catch(() => null);
  body.replaceChildren();
  if (!r) return text(body, "p", "غير متاح");
  const ai = r.ai;
  text(
    body,
    "p",
    "الذكاء الاصطناعي: " +
      ai.status +
      " · الحد اليومي " +
      (ai.approvedLimit ?? "غير متاح") +
      " · المستخدم " +
      (ai.used ?? "غير متاح") +
      " · المحجوز " +
      (ai.reserved ?? "غير متاح") +
      " · المتبقي " +
      (ai.remaining ?? "غير متاح") +
      " · التكلفة غير متاحة · زمن التوليد p50/p95 غير متاح" +
      " · الفيديو غير مفعّل · البديل: المحتوى المحلي المراجع",
  );
  const settingsBox = maybe("lab-settings");
  if (!settingsBox) return;
  const s = await api("lab/settings").catch(() => null);
  settingsBox.replaceChildren();
  if (!s) return;
  const labels: Record<string, string> = {
    lab_enabled: "المختبر",
    lab_report: "التقرير",
    lab_project: "المشروع",
    lab_research: "البحث",
    lab_ai: "الذكاء الاصطناعي",
    lab_knowledge: "استرجاع المعرفة",
    lab_export: "التصدير",
    lab_rating: "التقييم",
    lab_experimental: "ميزات تجريبية",
  };
  for (const [key, label] of Object.entries(labels)) {
    const row = text(
      settingsBox,
      "p",
      label +
        ": " +
        (s.values[key] === "1" ? "مفعّل" : "معطّل") +
        (s.meta?.[key]?.updatedAt
          ? " · آخر تغيير " + s.meta[key].updatedAt
          : ""),
    );
    if (canEdit) {
      const btn = text(
        row,
        "button",
        s.values[key] === "1" ? "تعطيل" : "تفعيل",
      );
      btn.onclick = async () => {
        const reason = prompt("سبب التغيير");
        if (!reason) return;
        await api("lab/settings", {
          key,
          value: s.values[key] === "1" ? "0" : "1",
          reason,
        })
          .then(() => healthStats(canEdit))
          .catch(failed);
      };
    }
  }
}
async function qrStats() {
  const form = el<HTMLFormElement>("qr-period");
  const status = el("qr-status");
  const days = String(new FormData(form).get("days") ?? "1");
  const cards = el("qr-stats");
  const ranking = el("qr-ranking");
  cards.replaceChildren();
  ranking.replaceChildren();
  el("qr-table").hidden = true;
  status.textContent = "جارٍ تحميل إحصاءات الباركود…";
  try {
    const result = await api("qr?days=" + encodeURIComponent(days));
    if (!result.available) {
      status.textContent = "لم تُربط قاعدة إحصاءات الباركود بعد.";
      return;
    }
    status.textContent = result.from + " — " + result.to + " (توقيت الكويت)";
    text(cards, "p", "إجمالي طلبات الروابط الموسومة " + result.total);
    for (const r of result.grades)
      text(cards, "p", "الصف " + r.grade + " · " + r.hits + " طلب");
    text(cards, "p", "باركود المنصة: " + result.platform);
    text(cards, "p", "باركود المواد: " + (result.total - result.platform));
    if (!result.rows.length) {
      text(cards, "p", "لا توجد طلبات روابط موسومة في هذه الفترة.");
      return;
    }
    const trackNames: Record<string, string> = {
      science: "علمي",
      literary: "أدبي",
      common: "مشترك",
    };
    for (const r of result.rows) {
      const tr = text(ranking, "tr", "");
      const subject = Array.from(
        el<HTMLFormElement>("period").querySelectorAll<HTMLOptionElement>(
          '[name="subject"] option',
        ),
      ).find((o) => o.value === r.subject)?.textContent;
      for (const v of [
        r.target === "/" ? "المنصة" : r.target,
        r.grade || "—",
        trackNames[r.track] || "—",
        subject || r.subject || "—",
        r.hits,
      ])
        text(tr, "td", String(v));
    }
    el("qr-table").hidden = false;
  } catch {
    status.textContent = "تعذّر تحميل إحصاءات الباركود.";
  }
}
function renderOverview(overview: any) {
  const todayCards = maybe("today-cards");
  if (todayCards && overview.today) {
    todayCards.replaceChildren();
    const rows = overview.today.activity?.rows || [];
    const get = (e: string) =>
      rows.find((r: any) => r.event === e)?.current ??
      (overview.today.activity ? 0 : "غير متاح");
    for (const [label, value] of [
      ["مشاهدات صفحات اليوم", get("page_view")],
      ["فتح كتاب أو مذكرة اليوم", get("book_open")],
      ["استجابات تنزيل اليوم", get("download_response_success")],
      ["مستندات مختبر اليوم", overview.today.lab?.generated ?? "غير متاح"],
      ["الفيديو", "غير مفعّل"],
      ["نشاط الآن", "غير متاح"],
    ]) {
      const card = text(todayCards, "div", label);
      text(card, "strong", String(value));
    }
    const meta = maybe("today-meta");
    if (meta && overview.today.activity)
      meta.textContent =
        "اليوم حتى " +
        overview.today.activity.clock +
        " بتوقيت الكويت (Asia/Kuwait) · لا يشمل أيامًا سابقة";
    const alertsPanel = maybe("alerts-panel"),
      alertsList = maybe("alerts");
    if (alertsPanel && alertsList) {
      alertsList.replaceChildren();
      alertsPanel.hidden = !overview.today.alerts?.length;
      for (const a of overview.today.alerts || [])
        text(alertsList, "li", a.message);
    }
  }
}
let latestOverview = 0;
async function refreshOverview() {
  const serial = ++latestOverview;
  const current = await api("overview").catch(() => null);
  if (serial !== latestOverview) return;
  if (current) renderOverview(current);
  else {
    maybe("today-cards")?.replaceChildren();
    const meta = maybe("today-meta");
    if (meta) meta.textContent = "تعذّر تحميل بيانات اليوم. أعد المحاولة.";
  }
}
async function start() {
  const overview = await api("overview");
  const { role, actions }: { role: string; actions: string[] } = overview;
  renderOverview(overview);
  el("role").textContent = roleNames[role];
  notice.textContent = "";
  if (actions.includes("analytics")) {
    el("insights").hidden = false;
    const subjects =
      el("period").querySelector<HTMLSelectElement>("[name=subject]")!;
    try {
      const response = await fetch("/api/v1/subjects");
      if (!response.ok) throw Error();
      for (const s of await response.json())
        subjects.add(new Option(s.subject_name, s.subject));
    } catch {
      subjects.disabled = true;
      subjects.options[0].text = "تعذّر تحميل المواد";
    }
    const activePeriod =
      el("period").querySelector<HTMLSelectElement>("[name=period]")!;
    for (const field of el("period").querySelectorAll<HTMLInputElement>(
      "input[type=date]",
    ))
      field.addEventListener("change", () => {
        activePeriod.value = "custom";
      });
    el("period").onsubmit = (e) => {
      e.preventDefault();
      stats().catch(failed);
      if (actions.includes("lab")) labStats().catch(() => {});
    };
    const refresh = maybe("refresh");
    if (refresh)
      refresh.onclick = () => {
        void refreshOverview();
        stats().catch(failed);
        if (actions.includes("lab")) labStats().catch(() => {});
      };
    await stats();
    // Moderate auto-refresh, visible tab only; midnight rollover is handled
    // server-side because the default period is recomputed per request.
    setInterval(() => {
      if (document.visibilityState === "visible") {
        api("overview")
          .then(renderOverview)
          .catch(() => {});
        stats().catch(() => {});
        if (actions.includes("lab")) labStats().catch(() => {});
        if (actions.includes("qr")) qrStats().catch(() => {});
      }
    }, 60000);
  }
  if (actions.includes("lab")) {
    const lab = maybe("lab-insights");
    if (lab) lab.hidden = false;
    const form = maybe("lab-period") as HTMLFormElement | null;
    if (form)
      form.onsubmit = (e) => {
        e.preventDefault();
        labStats().catch(failed);
      };
    await labStats().catch(() => {});
    const health = maybe("lab-health");
    if (health) health.hidden = false;
    await healthStats(actions.includes("lab_settings")).catch(() => {});
  }
  if (actions.includes("knowledge")) {
    const k = maybe("knowledge");
    if (k) k.hidden = false;
    await knowledgeStats(actions.includes("lab_review")).catch(() => {});
  }
  if (actions.includes("qr")) {
    el("qr-insights").hidden = false;
    el("qr-period").onsubmit = (e) => {
      e.preventDefault();
      qrStats().catch(failed);
    };
    await qrStats();
  }
  if (actions.includes("sync")) {
    const dry = el<HTMLButtonElement>("dry"),
      run = el<HTMLButtonElement>("run");
    el("sync").hidden = false;
    async function sync(dryRun: boolean) {
      dry.disabled = run.disabled = true;
      let cursor = null,
        count = 0,
        ignored = 0,
        unknown = 0;
      const msg = el("sync").querySelector("p[role]")!;
      try {
        do {
          const result = await api("sync", { dryRun, cursor });
          cursor = result.next;
          count += result.scanned;
          ignored += result.ignored;
          unknown += result.unknown;
          msg.textContent = `الحصر ${count}، المستبعد ${ignored}، غير الواضح ${unknown}`;
        } while (cursor);
        run.disabled = !dryRun;
      } catch {
        msg.textContent = "توقفت المزامنة. أعد المعاينة للاستئناف بأمان.";
      } finally {
        dry.disabled = false;
      }
    }
    dry.onclick = () => sync(true);
    run.onclick = () => sync(false);
  }
  if (actions.includes("catalog")) {
    el("catalog").hidden = false;
    const versions = await api("catalog");
    if (!versions.length) text(el("versions"), "p", "لا توجد إصدارات مسجّلة.");
    const labels: Record<string, string> = {
      review: "تسجيل مراجعة",
      approve: "اعتماد",
      publish: "نشر",
      withdraw: "سحب",
    };
    for (const row of versions) {
      const line = text(
        el("versions"),
        "div",
        row.title +
          " · " +
          row.id +
          " · " +
          row.state +
          " · " +
          row.reviews +
          " مراجعة",
      );
      line.className = "buttons";
      for (const a of row.state === "reviewing"
        ? ["review", "approve"]
        : row.state === "approved"
          ? ["publish"]
          : row.state === "published"
            ? ["withdraw"]
            : []) {
        if (!actions.includes(a)) continue;
        text(line, "button", labels[a]).onclick = async () => {
          const evidence = a === "review" ? prompt("مرجع المراجعة") : undefined;
          if (
            (a === "review" && !evidence) ||
            !confirm(labels[a] + " — " + row.title + "؟")
          )
            return;
          try {
            await api(a, { version: row.id, evidence });
            location.reload();
          } catch {
            failed();
          }
        };
      }
    }
  }
  for (const a of ["reports", "audit"])
    if (actions.includes(a)) {
      el(a).hidden = false;
      const lines = await api(a);
      if (!lines.length) text(el(a), "p", "لا توجد سجلات.");
      for (const row of lines)
        text(
          el(a),
          "p",
          a === "reports"
            ? `نسخة ${row.version} · صفحة ${row.page} · ${row.reason}`
            : `${row.created} UTC · ${row.action} · ${row.target} · ${row.result}`,
        );
    }
  if (actions.includes("settings")) {
    el("settings").hidden = false;
    const enabled = !(await api("settings")).some(
      (r: { key: string; value: string }) =>
        r.key === "reports" && r.value === "false",
    );
    const button = el("switch");
    button.textContent = enabled ? "إيقاف البلاغات" : "تشغيل البلاغات";
    button.onclick = () =>
      api("settings", { enabled: !enabled })
        .then(() => location.reload())
        .catch(failed);
  }
}
start().catch(failed);
