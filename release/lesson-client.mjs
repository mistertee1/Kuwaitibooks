import { showCover } from "./lesson-picture.mjs";
const rail = document.querySelector(".lessons");
if (rail) {
  const cards = [...rail.querySelectorAll(".lesson-card")];
  showCover(cards[0], cards[0].dataset.video);
  const num = (n) => Number(n).toLocaleString("ar-EG");
  let index = 0,
    visible = false,
    timer,
    observer;
  const viewed = new WeakSet(),
    lastClick = new WeakMap();
  const measure =
    navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl;
  function counts() {
    const data = cards[index].dataset;
    rail.querySelector("[data-views]").textContent = num(data.impressions);
    rail.querySelector("[data-clicks]").textContent = num(data.taps);
  }
  async function send(card, kind) {
    if (
      !measure ||
      document.visibilityState !== "visible" ||
      document.prerendering
    )
      return;
    try {
      const response = await fetch("/api/v1/lesson-event", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: kind + ":" + card.dataset.video,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
      });
      if (!response.ok) return;
      const row = await response.json();
      card.dataset.impressions = Math.max(
        +card.dataset.impressions,
        row.impressions,
      );
      card.dataset.taps = Math.max(+card.dataset.taps, row.clicks);
      if (card === cards[index]) counts();
    } catch {}
  }
  function schedule() {
    clearTimeout(timer);
    const card = cards[index];
    if (
      !measure ||
      !visible ||
      document.hidden ||
      document.prerendering ||
      viewed.has(card)
    )
      return;
    timer = setTimeout(() => {
      if (
        !visible ||
        card !== cards[index] ||
        document.hidden ||
        document.prerendering ||
        viewed.has(card)
      )
        return;
      viewed.add(card);
      send(card, "v");
    }, 1000);
  }
  if (measure && "IntersectionObserver" in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.target === cards[index]) {
            visible = e.isIntersecting && e.intersectionRatio >= 0.5;
            schedule();
          }
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(cards[index]);
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("prerenderingchange", schedule);
    window.addEventListener("pagehide", () => clearTimeout(timer));
    window.addEventListener("pageshow", schedule);
  }
  for (const card of cards) {
    function click(e) {
      if (
        !e.isTrusted ||
        e.defaultPrevented ||
        card !== cards[index] ||
        card.hidden ||
        (e.type === "auxclick" && e.button !== 1)
      )
        return;
      const now = performance.now();
      if (now - (lastClick.get(card) ?? -Infinity) < 800) return;
      lastClick.set(card, now);
      send(card, "c");
    }
    card.addEventListener("click", click);
    card.addEventListener("auxclick", click);
  }
  for (const btn of rail.querySelectorAll("[data-step]"))
    btn.onclick = () => {
      observer?.disconnect();
      visible = false;
      clearTimeout(timer);
      cards[index].hidden = true;
      index = (index + Number(btn.dataset.step) + cards.length) % cards.length;
      cards[index].hidden = false;
      showCover(cards[index], cards[index].dataset.video);
      document.getElementById("lesson-position").textContent =
        num(index + 1) + " من " + num(cards.length);
      counts();
      observer?.observe(cards[index]);
    };
}
