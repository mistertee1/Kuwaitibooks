try {
  document.documentElement.dataset.theme =
    localStorage.getItem("kb:theme") ||
    (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
} catch {}
document.addEventListener("DOMContentLoaded", () => {
  const el = document.documentElement,
    btn = document.getElementById("theme");
  const update = () =>
    btn.setAttribute("aria-pressed", String(el.dataset.theme === "dark"));
  update();
  btn.onclick = () => {
    el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
    update();
    try {
      localStorage.setItem("kb:theme", el.dataset.theme);
    } catch {}
  };
});
