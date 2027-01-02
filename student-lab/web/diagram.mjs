import { activityFigure } from "./figures.mjs";
import { anatomy } from "./anatomy.mjs";
// Orthographic projection of the lesson hierarchy. No external image request.
export function diagram({ topic, labels, figure }, en) {
  if (figure)
    return ["cord", "layers"].includes(figure)
      ? anatomy(figure)
      : activityFigure(figure);
  const c = document.createElement("canvas");
  c.width = 1440;
  c.height = 400;
  const g = c.getContext("2d");
  g.scale(1.5, 1.5);
  g.direction = en ? "ltr" : "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";
  function poly(v, color) {
    g.fillStyle = color;
    g.beginPath();
    for (const [x, y] of v) g.lineTo(x, y);
    g.closePath();
    g.fill();
  }
  function tile(x, y, w, h, text, root) {
    const b = y + h,
      d = 10,
      r = x + w;
    poly(
      [
        [x, b],
        [r, b],
        [r + d, b - d],
        [r + d, b + 4],
        [r, b + 15],
        [x, b + 15],
      ],
      root ? "#123540" : "#78b7a6",
    );
    poly(
      [
        [r, y],
        [r + d, y - d],
        [r + d, b + 4],
        [r, b + 15],
      ],
      root ? "#0c5451" : "#54a392",
    );
    poly(
      [
        [x, y],
        [r, y],
        [r + d, y - d],
        [x + d, y - d],
      ],
      root ? "#339c8a" : "#bde8d4",
    );
    let q = g.createLinearGradient(x, y, r, b);
    q.addColorStop(0, root ? "#075348" : "#e0f5e9");
    q.addColorStop(1, root ? "#0a7a65" : "#f4fcf7");
    g.fillStyle = q;
    g.fillRect(x, y, w, h);
    let size = 26,
      lines;
    do {
      g.font = "700 " + size + "px Plex,Arial,sans-serif";
      lines = [""];
      for (const word of text.split(" ")) {
        let next = (lines.at(-1) + " " + word).trim();
        if (g.measureText(next).width > w - 21 && lines.at(-1))
          lines.push(word);
        else lines[lines.length - 1] = next;
      }
      if (lines.length * size * 1.16 <= h - 4 || size <= 14) break;
      size--;
    } while (size);
    g.fillStyle = root ? "white" : "#103d41";
    lines.forEach((line, i) =>
      g.fillText(
        line,
        x + w / 2,
        y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.14,
        w - 15,
      ),
    );
  }
  const children = labels.length === 1 && labels[0] === topic ? [] : labels;
  const list = children.length
    ? children
    : [en ? "Idea" : "المفهوم", en ? "Example" : "التطبيق"];
  const width = 916 / list.length;
  for (let j = 0; j < list.length; j++) {
    const center = 22 + (j + 0.5) * width;
    g.strokeStyle = "#479988";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(480, 74);
    g.lineTo(480, 114);
    g.lineTo(center, 114);
    g.lineTo(center, 152);
    g.stroke();
    g.fillStyle = "#e2a849";
    g.beginPath();
    g.arc(center, 114, 7, 0, 7);
    g.fill();
    tile(
      center - width / 2 + 7,
      153,
      width - 24,
      85,
      list[en ? j : list.length - 1 - j],
      false,
    );
  }
  tile(89, 17, 774, 62, topic, true);
  return c;
}
