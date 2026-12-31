// Lucide SVGs are bundled locally. Text always provides the accessible name.
const icons = typeof STUDY_ICONS === "undefined" ? {} : STUDY_ICONS;
export const glyph = (name) =>
  icons[name]
    ? '<span class="glyph" aria-hidden="true">' + icons[name] + "</span>"
    : "";
const subjectIcons = {
  arabic: "pen-tool",
  balagha: "pen-line",
  nahw: "book-a",
  english: "languages",
  french: "languages",
  math: "calculator",
  physics: "atom",
  chemistry: "flask-conical",
  science: "flask-conical",
  biology: "leaf",
  geology: "layers",
  constitution: "scale",
  history: "landmark",
  geography: "globe",
  kuwait: "map-pin",
  watani: "map-pin",
  islamic: "book-open-text",
  quran: "book-open",
  digital: "monitor",
  it: "monitor",
  psychology: "brain",
  philosophy: "compass",
  home: "house",
};
export const subjectIcon = (key) => glyph(subjectIcons[key] || "book-open");
export const badge = (icon) => '<span class="badge">' + icon + "</span>";
