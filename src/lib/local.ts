export function read(key: string) {
  try {
    return localStorage.getItem("kb:" + key) || "";
  } catch {
    return "";
  }
}
export function store(key: string, value: string) {
  try {
    localStorage.setItem("kb:" + key, value);
    return true;
  } catch {
    return false;
  }
}
export const favorites = () =>
  new Set(
    read("saved")
      .split(",")
      .filter((id) => /^[a-z0-9-]{3,120}$/.test(id)),
  );
export const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
export async function send(path: string, body: object, signal?: AbortSignal) {
  const res = await fetch("/api/v1/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
    signal,
  });
  if (!res.ok) throw Error();
}

export { searchable } from "./search";

export function reviewNotice(status?: string) {
  if (status === "hold") return "موقوفة عن النشر · تداخل في الإجابات";
  if (status === "manual") return "تحتاج تدقيقًا يدويًا";
  return "";
}

// A slow module can arrive after the first keystrokes in the HTML search field.
export function saveSearch(value: string) {
  const url = new URL(location.href);
  url.hash = value ? new URLSearchParams({ q: value }).toString() : "";
  history.replaceState(null, "", url);
}
