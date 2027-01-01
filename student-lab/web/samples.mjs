// From the owner’s Student Lab prototype. General examples only.
const sourceMap = {
  "الجهاز العصبي":
    "OpenStax، Anatomy and Physiology 2e، الفصل 12: مراجعة الفصل.\nhttps://openstax.org/books/anatomy-and-physiology-2e/pages/12-chapter-review",
  "ترشيد المياه":
    "وكالة حماية البيئة الأمريكية (EPA)، WaterSense — Start Saving.\nhttps://www.epa.gov/watersense/start-saving",
  "الطاقة الشمسية":
    "وزارة الطاقة الأمريكية، Solar Photovoltaic Technology Basics.\nhttps://www.energy.gov/cmei/systems/solar-photovoltaic-technology-basics",
};
const headings = {
  "الجهاز العصبي": [
    "تعريف الجهاز العصبي",
    "أقسام الجهاز العصبي",
    "الاستجابات العصبية وأهميتها",
  ],
  "ترشيد المياه": [
    "مفهوم ترشيد المياه",
    "وسائل ترشيد المياه",
    "قياس الاستهلاك وتقليل الهدر",
  ],
  "الطاقة الشمسية": [
    "مفهوم الطاقة الشمسية",
    "تحويل ضوء الشمس إلى كهرباء",
    "فوائد الطاقة الشمسية وكفاءتها",
  ],
};
const samples = {
  "الجهاز العصبي": {
    intro:
      "الجهاز العصبي شبكة من الخلايا المتخصصة التي تستقبل المعلومات وتعالجها وتنسق استجابة الجسم للمؤثرات.",
    body: "ينقسم الجهاز العصبي إلى جهاز مركزي يشمل الدماغ والحبل الشوكي، وجهاز طرفي يربط أجزاء الجسم بهما. تنقل الخلايا العصبية الإشارات، وتساهم المشابك في انتقالها بين الخلايا.",
    detail:
      "تتيح الاستجابات الانعكاسية حماية الجسم بسرعة، مثل سحب اليد عند لمس جسم ساخن. ويتعاون الجهاز العصبي مع أجهزة الجسم للمحافظة على الاتزان الداخلي.",
    conclusion:
      "يساعد فهم الجهاز العصبي على تفسير الحركة والإحساس وأهمية حماية الدماغ والحبل الشوكي.",
    goal: "توضيح مسار إشارة عصبية مبسطة باستخدام نموذج ورقي.",
    tools: "ورق مقوى، أقلام، أسهم ورقية، لاصق آمن.",
    steps:
      "ارسم مستقبلاً حسياً وعصبوناً حسياً ومركزاً عصبياً وعصبوناً حركياً وعضلة. صلها بأسهم تمثل اتجاه انتقال المعلومات، ثم اشرح الفرق بين الاستجابة الإرادية والانعكاسية.",
    result:
      "النتيجة المتوقعة: يوضح النموذج انتقال المعلومات من المؤثر إلى الاستجابة. سجّل ما لاحظته عند شرح النموذج.",
    labels: ["مؤثر", "مركز عصبي", "استجابة"],
  },
  "ترشيد المياه": {
    intro:
      "الماء مورد أساسي للحياة، وترشيد استهلاكه يعني استخدامه بكفاءة دون الإضرار باحتياجات الإنسان.",
    body: "من وسائل الترشيد إغلاق الصنبور عند عدم الحاجة، وإصلاح التسربات، واستخدام أدوات موفرة للمياه. يساهم الوعي الأسري والمدرسي في تقليل الهدر.",
    detail:
      "يمكن مقارنة عادات الاستهلاك خلال عدة أيام، وتحديد النشاط الذي يستهلك أكثر، ثم تطبيق إجراء بسيط وملاحظة الفرق. يجب استخدام قياسات فعلية وعدم اختلاق النتائج.",
    conclusion:
      "يساعد ترشيد المياه على حماية الموارد وتقليل الهدر، وهو مسؤولية مشتركة.",
    goal: "ملاحظة أثر تغيير عادة واحدة في استهلاك المياه.",
    tools: "وعاء مدرج، ورقة تسجيل، قلم، ساعة.",
    steps:
      "اختر نشاطاً بسيطاً وآمناً وقس كمية الماء المستخدمة تحت ظروف ثابتة. طبق أسلوب توفير، وكرر القياس بنفس الظروف، ثم احسب الفرق وسجله.",
    result:
      "النتيجة المتوقعة: انخفاض الاستهلاك عند تقليل الهدر. اكتب القياسات الحقيقية وقارنها.",
    labels: ["قياس", "ترشيد", "مقارنة"],
  },
  "الطاقة الشمسية": {
    intro:
      "الطاقة الشمسية طاقة تصل إلى الأرض من الشمس، ويمكن الاستفادة منها في إنتاج الكهرباء أو الحرارة.",
    body: "تحول الخلايا الكهروضوئية جزءاً من ضوء الشمس إلى طاقة كهربائية. وتتأثر كمية الطاقة المتاحة بشدة الإضاءة وزاوية سقوطها ودرجة الحرارة.",
    detail:
      "تختلف ملاءمة التطبيقات بحسب الموقع والوقت والتكلفة. ومن فوائد الطاقة الشمسية تقليل الاعتماد على الوقود الأحفوري أثناء التشغيل، مع مراعاة أثر تصنيع المعدات والتخلص منها.",
    conclusion:
      "توفر الطاقة الشمسية فرصاً لتوليد الطاقة المتجددة، ويؤثر التصميم والظروف المحيطة في كفاءتها.",
    goal: "تصميم نموذج ورقي يشرح تحويل ضوء الشمس إلى كهرباء.",
    tools: "ورق، أقلام، صور توضيحية أو خلية تعليمية صغيرة تحت إشراف المعلم.",
    steps:
      "ارسم الشمس واللوح الشمسي والحمل الكهربائي. وضح مسار الطاقة بأسهم. إن توفرت خلية تعليمية مناسبة، قارن أداءها تحت إضاءة مختلفة بإشراف المعلم دون التعامل مع كهرباء المنزل.",
    result:
      "النتيجة المتوقعة: يوضح النموذج تغير الطاقة الناتجة مع الإضاءة. اكتب ملاحظاتك إن نفذت تجربة فعلية.",
    labels: ["ضوء الشمس", "خلية شمسية", "كهرباء"],
  },
};
export { sourceMap, headings, samples };
let serial = 0;
export function art(d, s) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    id = "g" + ++serial;
  svg.setAttribute("viewBox", "0 0 480 190");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", s[0]);
  svg.style.direction = "ltr";
  const add = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs || {}))
      n.setAttribute(k, String(v));
    parent.append(n);
    return n;
  };
  const defs = add("defs", {});
  function g(k, c) {
    let n = add(
      "radialGradient",
      { id: id + k, cx: "27%", cy: "22%", r: "80%" },
      defs,
    );
    c.forEach((v, i) =>
      add("stop", { offset: i * 50 + "%", "stop-color": v }, n),
    );
    return "url(#" + id + k + ")";
  }
  const teal = g("t", ["#D0F4E6", "#48B5A0", "#08665A"]),
    gold = g("g", ["#FFF2BD", "#EDBB67", "#A85E25"]),
    pink = g("p", ["#FFE9DC", "#E6A094", "#AC5363"]),
    blue = g("b", ["#E4F2FF", "#78B6F2", "#2460A7"]),
    purple = g("v", ["#EDE6FF", "#A391E2", "#6653A2"]);
  const path = (d, stroke, w, fill = "none") =>
    add("path", {
      d,
      stroke,
      "stroke-width": w,
      fill,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
  const circle = (cx, cy, r, fill) =>
    add("circle", { cx, cy, r, fill, stroke: "#142D3533", "stroke-width": 1 });
  const rect = (x, y, w, h, fill, rx = 8) =>
    add("rect", { x, y, width: w, height: h, fill, rx, stroke: "#142D3520" });
  const shadow = (x, y, r = 30) =>
    add("ellipse", { cx: x, cy: y, rx: r, ry: 6, fill: "#142D3518" });
  const label = (x, y, t, size = 12) => {
    const n = add("text", {
      x,
      y,
      "font-family": "Arial,Tahoma",
      "font-size": size,
      "font-weight": 600,
      fill: "#142D35",
      "text-anchor": "middle",
    });
    n.textContent = t;
    return n;
  };
  const arrow = (x, y, u, v) => {
    path("M" + x + " " + y + " L" + u + " " + v, "#247A68", 2.5);
    const a = Math.atan2(v - y, u - x);
    path(
      "M" +
        (u - 9 * Math.cos(a - 0.5)) +
        " " +
        (v - 9 * Math.sin(a - 0.5)) +
        " L" +
        u +
        " " +
        v +
        " L" +
        (u - 9 * Math.cos(a + 0.5)) +
        " " +
        (v - 9 * Math.sin(a + 0.5)),
      "#247A68",
      2.5,
    );
  };
  const cell = (x, y, r, c = teal) => {
    shadow(x, y + r + 7, r);
    circle(x, y, r, c);
    circle(x - 4, y - 4, r * 0.37, purple);
    add("ellipse", {
      cx: x - r * 0.26,
      cy: y - r * 0.55,
      rx: r * 0.3,
      ry: r * 0.12,
      fill: "#FFFFFFAA",
    });
  };
  const cube = (x, y, w = 63, hh = 44, c = teal) => {
    shadow(x + w / 2 + 9, y + hh + 11, w / 2 + 14);
    path(
      "M" + x + " " + y + " l" + w + " -12 l18 10 l-" + w + " 12 Z",
      "#FFF",
      1,
      c,
    );
    path(
      "M" + x + " " + y + " l" + w + " -12 v" + hh + " l-" + w + " 12 Z",
      "#267F7033",
      1,
      c,
    );
    path(
      "M" + (x + w) + " " + (y - 12) + " l18 10 v" + hh + " l-18 -10 Z",
      "#267F7044",
      1,
      "#619F91",
    );
  };
  const labels = () => s[2].forEach((t, i) => label([80, 240, 400][i], 165, t));
  rect(2, 2, 476, 186, "#EDF7F3", 11);
  if (s[1] === "neuron" || s[1] === "myelin") {
    shadow(240, 124, 130);
    for (const [x, y] of [
      [45, 31],
      [35, 70],
      [46, 118],
      [93, 20],
      [83, 132],
    ]) {
      path("M108 79 Q76 78 " + x + " " + y, "#267F73", 6);
      path(
        "M" + x + " " + y + " l-9 -10 M" + x + " " + y + " l-10 7",
        "#389C8C",
        3,
      );
    }
    path("M108 79 C176 70 228 85 291 79 S354 77 405 78", "#B16D3F", 9);
    for (let x = 160; x < 360; x += 48) {
      rect(x, 64, 35, 27, gold, 12);
      rect(x + 5, 66, 23, 5, "#FFF0C2", 5);
    }
    circle(108, 79, 27, teal);
    circle(105, 78, 10, purple);
    path(
      "M405 78 Q423 50 449 39 M405 78 Q431 78 450 78 M405 78 Q423 101 449 116",
      "#267F73",
      5,
    );
    arrow(174, 117, 330, 117);
    label(63, 155, s[2][0]);
    label(147, 174, s[2][1]);
    label(316, 155, s[2][2]);
    path("M63 141 L55 113 M147 160 L109 105 M316 140 L273 94", "#59766C", 1);
  } else if (s[1] === "synapse") {
    shadow(108, 140, 60);
    shadow(371, 140, 60);
    path(
      "M38 33 H124 Q190 36 187 84 Q187 135 124 138 H38 Z",
      "#08665A",
      2,
      teal,
    );
    path(
      "M443 33 H356 Q294 37 295 85 Q295 135 356 138 H443 Z",
      "#2460A7",
      2,
      blue,
    );
    for (let i = 0; i < 4; i++) {
      circle(145, 53 + i * 22, 9, gold);
      circle(218 + (i % 2) * 35, 53 + i * 22, 5, gold);
    }
    arrow(191, 86, 292, 86);
    labels();
  } else if (s[1] === "brain") {
    shadow(240, 161, 55);
    path("M240 66 Q247 110 240 151", "#A26957", 22);
    path("M240 72 Q245 110 240 151", "#F1B995", 11);
    for (const [x, y, r] of [
      [205, 58, 34],
      [237, 49, 34],
      [267, 62, 33],
      [209, 88, 28],
      [244, 82, 38],
      [275, 88, 26],
    ])
      circle(x, y, r, pink);
    path(
      "M206 38 q-14 19 9 24 t-5 27 M239 28 q-12 22 3 31 t-6 38 M274 48 q-21 12 -7 29",
      "#B46F6D",
      2.5,
    );
    label(105, 61, s[2][0]);
    path("M144 60 L174 65", "#59766C", 1.2);
    label(365, 131, s[2][1]);
    path("M310 126 L252 132", "#59766C", 1.2);
  } else if (s[1] === "reflex") {
    cell(80, 85, 26, gold);
    cube(208, 65, 48, 54, pink);
    path(
      "M380 59 Q340 85 380 113 Q433 110 428 85 Q433 60 380 59 Z",
      "#B66D6C",
      1.5,
      pink,
    );
    for (let i = 0; i < 3; i++)
      path("M367 " + (74 + i * 12) + " l49 0", "#A85C62", 2);
    arrow(112, 85, 201, 85);
    arrow(277, 85, 345, 85);
    labels();
  } else if (s[1] === "hormone") {
    cube(48, 64, 62, 49, gold);
    path(
      "M142 53 C205 35 267 47 332 51 L332 117 C268 108 210 111 142 124 Z",
      "#D88B92",
      1.5,
      pink,
    );
    [180, 205, 235, 271, 302].forEach((x, i) =>
      circle(x, 77 + (i % 2) * 20, 7, gold),
    );
    cell(400, 86, 32);
    arrow(130, 85, 150, 85);
    arrow(334, 85, 360, 85);
    labels();
  } else if (s[1] === "balance") {
    cube(201, 63, 66, 55);
    for (let i = 0; i < 6; i++)
      circle(62 + (i % 3) * 17, 65 + Math.floor(i / 3) * 18, 7, gold);
    for (let i = 0; i < 2; i++) circle(391 + i * 18, 85, 7, gold);
    arrow(118, 83, 192, 83);
    arrow(290, 83, 360, 83);
    path("M390 125 Q240 154 90 125", "#247A68", 2);
    labels();
  } else if (s[1] === "cells" || s[1] === "embryo") {
    cell(80, 85, 29, purple);
    cell(221, 78, 18);
    cell(259, 94, 18);
    [
      [-15, -15],
      [15, -15],
      [-15, 15],
      [15, 15],
    ].forEach(([dx, dy]) => cell(400 + dx, 85 + dy, 12, blue));
    arrow(114, 85, 193, 85);
    arrow(284, 85, 350, 85);
    labels();
  } else if (s[1] === "barrier") {
    for (let i = 0; i < 5; i++) {
      let x = 63 + (i % 2) * 29,
        y = 44 + i * 18;
      circle(x, y, 9, purple);
      for (let a = 0; a < 6; a++) {
        const z = (a * Math.PI) / 3;
        path(
          "M" +
            (x + 8 * Math.cos(z)) +
            " " +
            (y + 8 * Math.sin(z)) +
            " l" +
            5 * Math.cos(z) +
            " " +
            5 * Math.sin(z),
          "#6653A2",
          2,
        );
      }
    }
    for (let i = 0; i < 3; i++) cube(187, 45 + i * 26, 70, 23, pink);
    cell(400, 85, 34);
    arrow(112, 85, 175, 85);
    arrow(282, 85, 357, 85);
    labels();
  } else if (s[1] === "antibody") {
    shadow(200, 138, 69);
    path("M190 130 L190 85 L143 40 M202 130 L202 85 L249 40", "#3B7AA9", 17);
    path("M190 128 L190 85 L143 40 M202 128 L202 85 L249 40", blue, 11);
    path("M166 68 L132 38 M225 68 L260 38", gold, 10);
    circle(282, 41, 20, purple);
    circle(260, 41, 7, gold);
    label(181, 162, s[2][0]);
    label(362, 49, s[2][1]);
    path("M320 49 L292 41", "#59766C", 1);
  } else if (s[1] === "solar") {
    circle(80, 66, 30, gold);
    for (let i = 0; i < 8; i++) {
      let a = (i * Math.PI) / 4;
      path(
        "M" +
          (80 + 36 * Math.cos(a)) +
          " " +
          (66 + 36 * Math.sin(a)) +
          " l" +
          10 * Math.cos(a) +
          " " +
          10 * Math.sin(a),
        "#DB9A3F",
        3,
      );
    }
    path("M185 62 L276 42 L301 104 L210 125 Z", "#2460A7", 2, blue);
    for (let i = 1; i <= 3; i++)
      path(
        "M" +
          (185 + i * 23) +
          " " +
          (62 - i * 5) +
          " L" +
          (210 + i * 23) +
          " " +
          (125 - i * 5),
        "#FFFFFF",
        1.3,
      );
    for (let i = 1; i <= 2; i++)
      path(
        "M" +
          (185 + i * 8) +
          " " +
          (62 + i * 21) +
          " L" +
          (276 + i * 8) +
          " " +
          (42 + i * 21),
        "#FFFFFF",
        1.3,
      );
    path(
      "M384 56 L359 94 H381 L373 128 L417 80 H391 L401 56 Z",
      "#A85E25",
      1.5,
      gold,
    );
    arrow(123, 85, 176, 85);
    arrow(304, 85, 350, 85);
    labels();
  } else if (s[1] === "water") {
    for (const [x, y] of [
      [80, 78],
      [400, 85],
    ]) {
      shadow(x, 128, 32);
      path(
        "M" +
          x +
          " " +
          (y - 34) +
          " C" +
          (x - 15) +
          " " +
          (y - 4) +
          " " +
          (x - 35) +
          " " +
          (y + 15) +
          " " +
          (x - 20) +
          " " +
          (y + 30) +
          " Q" +
          x +
          " " +
          (y + 49) +
          " " +
          (x + 20) +
          " " +
          (y + 30) +
          " C" +
          (x + 35) +
          " " +
          (y + 15) +
          " " +
          (x + 15) +
          " " +
          (y - 4) +
          " " +
          x +
          " " +
          (y - 34),
        "#3577B8",
        1.4,
        blue,
      );
    }
    cube(195, 60, 68, 53, blue);
    path("M211 61 V40 Q211 25 240 25 Q267 25 267 45 V55", "#61969A", 12);
    arrow(114, 85, 181, 85);
    arrow(284, 85, 360, 85);
    labels();
  } else if (s[1] === "shield") {
    cell(80, 85, 27, blue);
    shadow(240, 133, 35);
    path(
      "M207 48 Q240 32 273 48 V85 Q267 113 240 128 Q213 113 207 85 Z",
      "#08665A",
      1.5,
      teal,
    );
    path("M225 81 l10 11 l21 -24", "#FFF", 5);
    cell(400, 85, 27, gold);
    arrow(112, 85, 199, 85);
    arrow(281, 85, 367, 85);
    labels();
  } else {
    cube(205, 53, 68, 57);
    rect(226, 73, 27, 22, "#FFFFFFB0", 4);
    path("M228 92 l9 -9 l5 5 l5 -7 l4 11", "#08665A", 2);
    label(
      240,
      151,
      d.en
        ? "Add a topic-specific illustration"
        : "استبدل الصورة برسم يشرح الموضوع",
      14,
    );
    label(240, 174, String(s[2][0]).slice(0, 42), 11);
  }
  return svg;
}
