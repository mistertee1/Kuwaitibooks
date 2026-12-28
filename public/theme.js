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

// The entry module itself cannot display a retry action if the network drops.
window.addEventListener(
  "error",
  (event) => {
    const script = event.target;
    if (
      !(script instanceof HTMLScriptElement) ||
      script.type !== "module" ||
      !script.src.startsWith(location.origin + "/_astro/")
    )
      return;
    const warn = () => {
      const main = document.getElementById("main");
      if (!main || document.getElementById("module-retry")) return;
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
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", warn, { once: true });
    else warn();
  },
  true,
);
