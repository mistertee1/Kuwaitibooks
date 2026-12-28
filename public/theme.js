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

// Student entry modules run before DOMContentLoaded. A failed module graph
// does not consistently raise a window error in every browser.
document.addEventListener("DOMContentLoaded", () => {
  const main = document.getElementById("main");
  if (
    document.documentElement.dataset.pageReady ||
    !main?.querySelector("#query, #study-query, #book, #gallery")
  )
    return;
  const banner = document.createElement("div");
  banner.id = "module-retry";
  banner.setAttribute("role", "alert");
  banner.textContent =
    "تعذّر تحميل أدوات الصفحة. تأكد من الاتصال وحاول مرة أخرى.";
  const button = document.createElement("button");
  button.textContent = "إعادة التحميل";
  button.onclick = () => location.reload();
  banner.append(button);
  main.prepend(banner);
});
