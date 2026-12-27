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

export const searchable = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[إآأٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
