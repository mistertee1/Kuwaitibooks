(() => {
  const open = document.getElementById("kb-ad-demo-open");
  const dialog = document.getElementById("kb-ad-dialog");
  if (!open || !dialog || typeof dialog.showModal !== "function") return;
  open.addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("close", () => open.focus());
})();
