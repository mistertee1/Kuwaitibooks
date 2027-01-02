import pages from "./solution-pages.json" with { type: "json" };
export function track(s) {
  return (
    s.track ||
    (s.grade >= 11 &&
    ["maths", "biology", "physics", "chemistry", "geology"].includes(s.id)
      ? "science"
      : "common")
  );
}
export function inTrack(s, mode) {
  return mode === "all" || track(s) === "common" || track(s) === mode;
}
export function locators(s, t, src) {
  const matches = pages[s.id + s.grade]?.[t?.[0]];
  return src.flatMap((x) => {
    const p = x.page || matches?.[x.name];
    return !Number.isInteger(p)
      ? []
      : [
          {
            title: x.name,
            page: p,
            source:
              x.origin ||
              (x.page
                ? s.origin === "memo"
                  ? "مذكرة"
                  : "كتاب وتمارينه"
                : "تطابق آلي مع الحل المضاف، يحتاج مراجعة"),
            direct: !!x.page,
          },
        ];
  });
}
