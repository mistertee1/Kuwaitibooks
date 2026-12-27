import * as fonts from "fontkit";
import sharp from "sharp";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const t = JSON.parse(readFileSync("src/styles/tokens.json"));
const { light, dark, ...colors } = t;
const props = (obj) =>
  Object.entries(obj)
    .map(([k, v]) => "  --" + k + ": " + v + ";")
    .join("\n");
writeFileSync(
  "src/styles/tokens.css",
  ":root {\n" +
    props({ ...colors, ...light }) +
    "\n  --ease-out: cubic-bezier(0.23,1,0.32,1);\n  --press: 160ms;\n}\n:root[data-theme=dark] {\n  color-scheme: dark;\n" +
    props(dark) +
    "\n}\n",
);
const dir = "public/brand/";
const ar = "@fontsource/ibm-plex-sans-arabic",
  en = "@fontsource-variable/manrope";
for (const name of [ar, en])
  copyFileSync(
    "node_modules/" + name + "/LICENSE",
    dir + name.split("/")[1] + "-OFL.txt",
  );
const arabic = fonts.openSync(
  "node_modules/" + ar + "/files/ibm-plex-sans-arabic-arabic-700-normal.woff2",
);
const latin = fonts
  .openSync("node_modules/" + en + "/files/manrope-latin-wght-normal.woff2")
  .getVariation({ wght: 700 });
function outline(font, text, width, y, spacing = 0) {
  const { glyphs, positions } = font.layout(text);
  let x = 0;
  const paths = glyphs
    .map((g, i) => {
      const p = positions[i],
        out =
          '<path transform="translate(' +
          (x + p.xOffset) +
          " " +
          p.yOffset +
          ')" d="' +
          g.path.toSVG() +
          '"/>';
      x += p.xAdvance + spacing;
      return out;
    })
    .join("");
  const s = width / (x - spacing);
  return (
    '<g transform="translate(0 ' +
    y +
    ") scale(" +
    s +
    " " +
    -s +
    ')">' +
    paths +
    "</g>"
  );
}
const svg = (w, h, content) =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
  w +
  " " +
  h +
  '" width="' +
  w +
  '" height="' +
  h +
  '"><title>كويتي بوكس</title>' +
  content +
  "</svg>";
const primary = colors["brand-primary"],
  ink = colors["brand-ink"];
function mark(color, accent, small = false) {
  return (
    '<g fill="' +
    color +
    '">' +
    (small
      ? '<path d="M37 15 43 61H30ZM63 2 71 56H56Z"/><circle cx="37" cy="41" r="10"/><circle cx="63" cy="29" r="12"/><path d="M4 53Q30 54 50 75Q70 54 96 53V73Q70 73 50 95Q30 73 4 73Z"/>'
      : '<path d="M36 18 40 60 32 55ZM62 2 67 53 57 60Z"/><circle cx="36" cy="41" r="8.5"/><circle cx="62" cy="28" r="11"/><path d="M12 48Q35 50 50 72Q65 50 88 48L90 60Q66 61 50 80Q34 61 10 60Z"/><path fill="' +
        accent +
        '" d="M5 65Q31 64 50 85Q69 64 95 65L98 78Q72 75 50 95Q28 75 2 78Z"/>') +
    "</g>"
  );
}
const words =
  outline(arabic, "كويتي بوكس", 210, 52) +
  outline(latin, "KUWAITI BOOKS", 209, 98, 315);
const save = (name, data) => writeFileSync(dir + name + ".svg", data + "\n");
for (const [suffix, c, a] of [
  ["", primary, ink],
  ["-mono", ink, ink],
  ["-reverse", "#FFFFFF", "#FFFFFF"],
]) {
  const symbol = mark(c, a);
  save("mark" + suffix, svg(100, 100, symbol));
  save(
    "horizontal" + suffix,
    svg(
      342,
      112,
      '<g transform="translate(6 3)" fill="' +
        a +
        '">' +
        words +
        '</g><g transform="translate(236 6)">' +
        symbol +
        "</g>",
    ),
  );
  save(
    "vertical" + suffix,
    svg(
      234,
      239,
      '<g transform="translate(57 2) scale(1.2)">' +
        symbol +
        '</g><g transform="translate(12 128)" fill="' +
        a +
        '">' +
        words +
        "</g>",
    ),
  );
}
const micro = svg(100, 100, mark(primary, ink, true));
save("micro", micro);
const png = async (data, w, name) =>
  sharp(Buffer.from(data))
    .resize(w)
    .png({ palette: true, quality: 100 })
    .toFile(dir + name + ".png");
for (const n of [16, 32]) await png(micro, n, "favicon-" + n);
for (const name of ["mark", "horizontal", "vertical"])
  await png(
    readFileSync(dir + name + ".svg"),
    name === "horizontal" ? 1024 : 512,
    name,
  );
for (const n of [192, 512])
  await png(
    svg(
      100,
      100,
      '<path fill="' +
        primary +
        '" d="M0 0H100V100H0Z"/><g transform="translate(14 14) scale(.72)">' +
        mark("#fff", colors["brand-energy"]) +
        "</g>",
    ),
    n,
    "icon-" + n,
  );
