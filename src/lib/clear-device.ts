const start = document.querySelector<HTMLButtonElement>("#clear-start");
if (start) {
  const question = document.getElementById("clear-question")!,
    cancel = document.getElementById("clear-cancel")!,
    confirm = document.getElementById("clear-confirm")!,
    result = document.getElementById("clear-result")!;
  start.hidden = false;
  start.onclick = () => {
    question.hidden = false;
    start.hidden = true;
    result.textContent = "";
    cancel.focus();
  };
  const back = () => {
    question.hidden = true;
    start.hidden = false;
    start.focus();
  };
  cancel.onclick = back;
  confirm.onclick = () => {
    let complete = true;
    for (const name of ["localStorage", "sessionStorage"] as const) {
      try {
        const storage = window[name];
        for (let i = storage.length - 1; i >= 0; i--) {
          const key = storage.key(i);
          if (key?.startsWith("kb:")) storage.removeItem(key);
        }
      } catch {
        complete = false;
      }
    }
    back();
    result.textContent = complete
      ? "تم مسح بيانات كويتي بوكس من هذا المتصفح."
      : "تعذّر مسح بعض البيانات. امسح بيانات الموقع من إعدادات المتصفح.";
  };
}
