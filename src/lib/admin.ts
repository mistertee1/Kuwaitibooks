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
async function api(path: string, body?: object) {
  const r = await fetch(
    "/api/v1/admin/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.ok) throw Error();
  return r.json();
}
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
async function stats() {
  const request = ++latestStats;
  const form = el<HTMLFormElement>("period"),
    p = new URLSearchParams();
  new FormData(form).forEach((v, k) => {
    if (v) p.set(k, String(v));
  });
  const out = el("events"),
    cards = el("stats");
  out.replaceChildren();
  cards.replaceChildren();
  el("ranking").replaceChildren();
  el("rank-table").hidden = true;
  el("no-ranks").hidden = true;
  notice.textContent = "جارٍ تحديث الإحصاءات…";
  const result = await api("analytics?" + p).catch(() => {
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
      String(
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
    for (const val of [names[r.event] || r.event, r.current, r.previous])
      text(tr, "td", String(val));
  }
  notice.textContent = result.unlinked
    ? "لم يُربط عداد موقع الطلاب. المعروض يخص السجل المحلي للإدارة فقط."
    : rows.length
      ? "عدادات مجمعة حسب اليوم، بدون معرف للطالب."
      : "ما في بيانات مسجلة لهالفترة.";
}
async function qrStats() {
  const form = el<HTMLFormElement>("qr-period");
  const status = el("qr-status");
  const days = String(new FormData(form).get("days") ?? "30");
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
async function start() {
  const { role, actions }: { role: string; actions: string[] } =
    await api("overview");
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
    el("period").onsubmit = (e) => {
      e.preventDefault();
      stats().catch(failed);
    };
    await stats();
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
