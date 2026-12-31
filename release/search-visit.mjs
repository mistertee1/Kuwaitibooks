// One conversion per eligible tab, with no user/session identifier.
const key = "kb:search-window:v1";
const lifetime = 30 * 60 * 1000;
const host = "https://kuwaitibooks.com";
export function searchReferral(raw) {
  try {
    const u = new URL(raw);
    return (
      u.protocol === "https:" &&
      /^(?:www\.)?(?:google\.com(?:\.kw)?|google\.co\.uk|google\.(?:ae|com\.sa)|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(
        u.hostname,
      )
    );
  } catch {
    return false;
  }
}
export function observeVisit(win) {
  const doc = win.document;
  if (
    win.location.origin !== host ||
    win.location.search === "?preview=layout" ||
    win.top !== win ||
    !/^\/(?:$|grades(?:\/|$)|study\/)/.test(win.location.pathname) ||
    win.navigator.globalPrivacyControl ||
    win.navigator.doNotTrack === "1"
  )
    return;
  const store = win.sessionStorage;
  function clearExpired() {
    try {
      const state = JSON.parse(store.getItem(key) || "null");
      if (!state) return;
      const left = state.until - Date.now();
      if (!(left > 0 && left <= lifetime)) store.removeItem(key);
      else win.setTimeout?.(clearExpired, left + 1);
    } catch {}
  }
  clearExpired();
  const send = (body) =>
    win.fetch("/api/v1/search-visit", {
      method: "POST",
      body,
      credentials: "omit",
      referrerPolicy: "origin",
      mode: "same-origin",
      keepalive: true,
      cache: "no-store",
      headers: { "Content-Type": "text/plain" },
    });
  let rendered = false,
    pending = false;
  function count() {
    try {
      if (doc.visibilityState !== "visible" || pending) return;
      const visit = JSON.parse(store.getItem(key) || "null");
      if (
        !visit ||
        Date.now() >= visit.until ||
        visit.done ||
        !rendered ||
        !visit.day
      )
        return;
      store.setItem(key, JSON.stringify({ ...visit, done: true }));
      send("read:" + visit.day).catch(() => {});
    } catch {}
  }
  function begin() {
    if (doc.visibilityState !== "visible") return;
    doc.removeEventListener("visibilitychange", begin);
    try {
      const nav = win.performance.getEntriesByType("navigation")[0]?.type;
      const external = doc.referrer && new URL(doc.referrer).origin !== host;
      if (nav === "reload" || nav === "back_forward" || !external) return;
      if (!searchReferral(doc.referrer)) {
        store.removeItem(key);
        return;
      }
      const current = JSON.parse(store.getItem(key) || "null");
      if (current?.until > Date.now()) return;
      const until = Date.now() + lifetime;
      store.setItem(key, JSON.stringify({ until }));
      clearExpired();
      pending = true;
      send("entry")
        .then(async (r) => {
          if (!r.ok) throw Error();
          const day = await r.text();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error();
          const existing = JSON.parse(store.getItem(key) || "null");
          if (existing?.until !== until) return;
          store.setItem(key, JSON.stringify({ until, day }));
          pending = false;
          count();
        })
        .catch(() => {});
    } catch {}
  }
  win.addEventListener(
    "kb:page-visible",
    () => {
      rendered = true;
      count();
    },
    { once: true },
  );
  doc.addEventListener("visibilitychange", begin);
  doc.addEventListener("visibilitychange", count);
  begin();
}
