// Schematic illustrations for reviewed exercises, drawn entirely on device.
export function activityFigure(type) {
  const c = document.createElement("canvas");
  c.width = 1920;
  c.height = 560;
  const g = c.getContext("2d");
  g.scale(2, 2);
  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const dark = "#142d35",
    green = "#08665a",
    gold = "#dca842";
  g.fillStyle = "#f2f8f6";
  g.beginPath();
  g.roundRect(0, 0, 960, 280, 26);
  g.fill();
  function label(t, x, y, max = 350) {
    g.font = "bold 30px Plex,Arial";
    g.fillStyle = dark;
    g.fillText(t, x, y, max);
  }
  function line(coords, w = 4, color = green) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    for (const [x, y] of coords) g.lineTo(x, y);
    g.stroke();
  }
  function rect(x, y, w, h, col) {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  }
  if (type === "waterRatio") {
    for (let n = 0; n < 100; n++)
      rect(
        307 + (n % 20) * 18,
        92 + Math.floor(n / 20) * 21,
        15,
        18,
        n < 71 ? "#2286a3" : gold,
      );
    label("توزيع سطح الأرض", 480, 45);
    label("ماء ٧١٪", 789, 143);
    label("يابسة ٢٩٪", 168, 143);
    line(
      [
        [679, 106],
        [754, 106],
      ],
      6,
      "#2286a3",
    );
    line(
      [
        [196, 180],
        [280, 180],
      ],
      6,
      gold,
    );
    label("كل مربع يمثل ١٪", 480, 235);
  } else if (type === "areas") {
    for (const [x, n] of [
      [698, 1],
      [178, 2],
    ]) {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          rect(
            x + 80 * i,
            192 - 62 * (j + 1),
            78,
            60,
            j === i ? green : "#5caa97",
          );
        }
      label(
        n === 1 ? "المساحة الأصلية" : "أربعة أمثال المساحة",
        x + 40 * n,
        230,
      );
    }
    label("مضاعفة الطول والعرض", 485, 32);
    line(
      [
        [601, 139],
        [400, 139],
        [418, 122],
      ],
      6,
      gold,
    );
    line(
      [
        [400, 139],
        [418, 156],
      ],
      6,
      gold,
    );
  } else if (type === "roots") {
    rect(265, 132, 430, 122, "#f1dfbf");
    line(
      [
        [265, 132],
        [695, 132],
      ],
      4,
      "#987145",
    );
    line(
      [
        [480, 46],
        [480, 132],
      ],
      12,
    );
    for (let i of [1, -1]) {
      g.beginPath();
      g.ellipse(480 + i * 45, 69, 53, 20, -i * 0.52, 0, Math.PI * 2);
      g.fillStyle = "#449663";
      g.fill();
      for (let j = 1; j <= 3; j++)
        line(
          [
            [480, 131],
            [480 + i * 21 * j, 156],
            [480 + i * 46 * j, 185],
            [480 + i * 49 * j, 231 - j * 10],
          ],
          7 - j,
          "#915731",
        );
    }
    line(
      [
        [480, 132],
        [480, 232],
      ],
      7,
      "#915731",
    );
    label("الجذور", 810, 180);
    line(
      [
        [732, 181],
        [601, 181],
      ],
      3,
    );
    label("الساق", 150, 110);
    line(
      [
        [223, 110],
        [470, 110],
      ],
      3,
    );
    label("تثبيت وامتصاص", 146, 219, 260);
  } else if (type === "scatter") {
    for (const [x, sign] of [
      [100, -1],
      [575, 1],
    ]) {
      line(
        [
          [x, 32],
          [x, 196],
          [x + 286, 196],
        ],
        4,
        dark,
      );
      for (const [i, a] of [4, -13, 8, -9, 11, -5, -11, 8, -4].entries()) {
        const X = x + 25 + 29 * i,
          Y = 117 - sign * (i - 4) * 14 + a;
        g.beginPath();
        g.arc(X, Y, 9, 0, Math.PI * 2);
        g.fillStyle = green;
        g.fill();
      }
      label(sign > 0 ? "ارتباط موجب" : "ارتباط سالب", x + 145, 236);
    }
  }
  return c;
}
