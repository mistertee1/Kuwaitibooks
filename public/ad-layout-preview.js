(() => {
  const open = document.getElementById("kb-ad-demo-open");
  const dialog = document.getElementById("kb-ad-dialog");
  if (!open || !dialog || typeof dialog.showModal !== "function") return;
  open.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("close", () => open.focus());
})();
(() => {
  const main = document.querySelector("main[data-kb-review]");
  if (!main) return;
  const grid =
    main.querySelector("#sections, #study-list") ||
    (location.pathname === "/library/" ? main.querySelector("#results") : null);
  if (!grid) return;
  const ad = document.createElement("aside");
  ad.className = "kb-ad-slot kb-ad-grid";
  ad.dataset.adPlacement = "grid";
  ad.setAttribute("aria-label", "معاينة مساحة إعلانية");
  ad.innerHTML =
    '<strong>مساحة إعلانية · معاينة</strong><span>بين البطاقات</span><small dir="ltr">300×250</small>';
  const update = () => {
    const cards = [...grid.children].filter(
      (n) =>
        n !== ad &&
        !n.hidden &&
        n.matches("a,article,section,.study-group,.folder,.book-card"),
    );
    if (cards.length > 8 && cards[7].nextElementSibling !== ad)
      cards[7].after(ad);
    else if (cards.length < 9 && ad.isConnected) ad.remove();
  };
  new MutationObserver(update).observe(grid, {
    childList: true,
    subtree: true,
    attributeFilter: ["hidden"],
  });
  update();
})();
