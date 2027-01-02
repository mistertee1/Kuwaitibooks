// Schematic, not to scale. The leaders terminate on the structures they name.
export function anatomy(mode) {
  const c = document.createElement("canvas");
  c.width = 1920;
  c.height = 560;
  const g = c.getContext("2d");
  g.scale(2, 2);
  g.direction = "rtl";
  g.textAlign = "center";
  g.textBaseline = "middle";
  function grad(x, w, a, b, z) {
    const f = g.createLinearGradient(x, 0, x + w, 0);
    f.addColorStop(0, a);
    f.addColorStop(0.42, b);
    f.addColorStop(1, z);
    return f;
  }
  function shape(d, fill, stroke = "#285653") {
    const p = new Path2D(d);
    g.fillStyle = fill;
    g.fill(p);
    g.lineWidth = 2;
    g.strokeStyle = stroke;
    g.stroke(p);
  }
  function dot(x, y, r, color) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = color;
    g.fill();
  }
  function call(text, x, y, lineY) {
    const right = x > 480,
      end = right ? 655 : 305;
    g.lineWidth = 3;
    g.strokeStyle = "#16776f";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(end + (right ? -30 : 30), lineY);
    g.lineTo(end, lineY);
    g.stroke();
    dot(x, y, 6, "#075d54");
    g.fillStyle = "#142d35";
    g.font = "700 31px Plex,Arial";
    g.fillText(text, right ? 800 : 160, lineY, 274);
  }
  g.fillStyle = "#f1f8f6";
  g.beginPath();
  g.roundRect(0, 0, 960, 280, 26);
  g.fill();
  if (mode === "cord") {
    shape(
      "M350 98 L350 151 C350 243 610 243 610 151 L610 98 Z",
      grad(350, 260, "#6e9996", "#eef7f2", "#588881"),
    );
    shape(
      "M480 36 C457 19 350 32 350 98 C350 147 430 184 471 161 L480 138 L489 161 C530 184 610 147 610 98 C610 32 503 19 480 36Z",
      grad(350, 260, "#dedacd", "#fffef6", "#eceadd"),
    );
    shape(
      "M480 88 C447 87 447 59 405 47 C432 77 406 81 430 94 C389 120 414 148 446 127 Q480 99 514 127 C546 148 571 120 530 94 C554 81 528 77 555 47 C513 59 513 87 480 88Z",
      grad(410, 140, "#576675", "#93a3b0", "#435161"),
      "#435467",
    );
    dot(480, 98, 9, "#fff8e0");
    call("المادة البيضاء", 565, 108, 128);
    call("قرن خلفي", 534, 65, 42);
    call("المادة الرمادية", 440, 89, 54);
    call("القناة المركزية", 480, 98, 158);
  } else {
    const layers = [
      ["#9b6256", "#f4b097", "#ad6042"],
      ["#41899d", "#b0e4f0", "#2c819f"],
      ["#886994", "#d9c4e7", "#795087"],
      ["#97632e", "#ffdb96", "#b47b3c"],
    ];
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(0, 152 - i * 42);
      shape(
        "M354 40 L491 75 L606 42 V60 L491 95 L354 59 Z",
        grad(355, 254, ...layers[i]),
      );
      shape("M354 40 L470 10 L606 42 L491 75 Z", layers[i][1]);
      g.restore();
    }
    call("الأم الجافية", 536, 72, 43);
    call("الأم العنكبوتية", 421, 102, 86);
    call("السائل الدماغي الشوكي", 546, 154, 154);
    call("الأم الحنون", 420, 218, 193);
  }
  g.fillStyle = "#08665a";
  g.font = "700 28px Plex,Arial";
  g.fillText(
    mode === "cord" ? "مقطع عرضي للحبل الشوكي" : "السحايا والحيّز تحت العنكبوتي",
    480,
    252,
  );
  return c;
}
