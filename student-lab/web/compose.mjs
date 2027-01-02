import reviewed from "./reviewed.json" with { type: "json" };
import { anchors } from "./anchors.mjs";
import { literaryAxes, literaryDraft } from "./literary.mjs";
import { matchesBook, bookMaterial, buildLesson } from "./central.mjs";
// Public study notes only. No registry, student input or source paths in the reading set.
import g1 from "./readings/1.json" with { type: "json" };
import g2 from "./readings/2.json" with { type: "json" };
import g3 from "./readings/3.json" with { type: "json" };
import g4 from "./readings/4.json" with { type: "json" };
import g5 from "./readings/5.json" with { type: "json" };
import g6 from "./readings/6.json" with { type: "json" };
import g7 from "./readings/7.json" with { type: "json" };
import g8 from "./readings/8.json" with { type: "json" };
import g9 from "./readings/9.json" with { type: "json" };
import g10 from "./readings/10.json" with { type: "json" };
import g11 from "./readings/11.json" with { type: "json" };
import g12 from "./readings/12.json" with { type: "json" };
const readings = [
  ...g1,
  ...g2,
  ...g3,
  ...g4,
  ...g5,
  ...g6,
  ...g7,
  ...g8,
  ...g9,
  ...g10,
  ...g11,
  ...g12,
];
const bank = new Map(
  readings.map(([k, l, lead, blocks]) => [k + "/" + l, { lead, blocks }]),
);
const key = (s, t) => s.id + s.grade + "/" + t[0];
const uniq = (a) => [...new Set(a.filter(Boolean))];
const method = {
  constitution: [
    "تحديد القاعدة الدستورية والمعنى الذي تقرره",
    "ربط القاعدة بمثال من حقوق الأفراد أو اختصاصات السلطات",
    "المبدأ، ومعناه، ومثال عليه",
  ],
  maths: [
    "تحديد المعطيات ثم اختيار العلاقة التي تربطها بالمطلوب",
    "التعويض في العلاقة الأصلية ومقارنة الناتج بالمعطيات",
    "المعطيات، والعملية المناسبة، والناتج",
  ],
  arabic: [
    "قراءة العبارة في سياقها ثم تحديد الكلمات التي تحمل معناها",
    "ربط المعنى بشاهد من العبارة ومعرفة ما يتغير عند استبدال كلمة بأخرى",
    "العبارة، ودلالتها، والشاهد عليها",
  ],
  nahw: [
    "تحديد موقع الكلمة والعامل الذي يؤثر فيها",
    "مقارنة العلامة الإعرابية بموقع الكلمة في الجملة",
    "المثال، والموقع الإعرابي، والعلامة",
  ],
  balagha: [
    "تحديد الألفاظ المتقابلة أو المترابطة في النص",
    "مقارنة العبارة بصياغة مباشرة لرصد أثر الأسلوب في المعنى",
    "الشاهد، ونوع الأسلوب، وأثره",
  ],
  quran: [
    "قراءة الآيات في سياق السورة والرجوع إلى معاني المفردات",
    "ربط دلالة الألفاظ بسياق الآيات ومراجعة النص في المصحف",
    "اسم السورة، والموضع، وما يدل عليه",
  ],
  islamic: [
    "تمييز الفكرة الرئيسة من الشواهد التي توضح معناها",
    "ربط الدلالة بسلوك يومي يوضح أثرها في الفرد والمجتمع",
    "المعنى، والشاهد، وأثره في السلوك",
  ],
  kuwait: [
    "تحديد المكان والظروف المرتبطة به",
    "تمييز الأسباب من النتائج ومقارنة أثرها في حياة الناس",
    "المكان، والظروف، والأثر",
  ],
  watani: [
    "ربط ما نتعلمه في الصف بمواقف من البيت والمدرسة والوطن",
    "اختيار مثال من الحياة في الكويت يوضح هذه الفكرة",
    "الفكرة، ومثال من الكويت، وأهميته",
  ],
  digital: [
    "تحديد المهمة والأداة المناسبة لتنفيذها",
    "مقارنة النتيجة بالهدف وتجربة مثال آخر ببيانات افتراضية",
    "المهمة، وطريقة التنفيذ، والناتج المتوقع",
  ],
  it: [
    "تحديد المدخلات والعمليات والمخرجات المطلوبة",
    "تتبّع أثر كل خطوة في الناتج باستخدام بيانات تدريبية",
    "المدخلات، وخطوات المعالجة، والمخرجات",
  ],
  home: [
    "ربط الفكرة بموقف متكرر في الحياة اليومية",
    "مقارنة الخيارات وفق فائدتها وملاءمتها للموقف",
    "الحاجة، والاختيار، والنتيجة المتوقعة",
  ],
  science: [
    "وصف الظاهرة وتحديد العوامل المؤثرة فيها",
    "التمييز بين ما يمكن ملاحظته والتفسير الذي تدعمه الملاحظة",
    "الملاحظة، وتفسيرها، ومثال عليها",
  ],
  biology: [
    "تحديد التركيب ودراسة وظيفته وصلته بالأجزاء الأخرى",
    "ربط خصائص كل جزء بالدور الذي يؤديه في الكائن الحي",
    "التركيب، والوظيفة، ومثال يوضّح العلاقة",
  ],
  physics: [
    "تحديد الكميات الفيزيائية ووحداتها والعلاقة التي تجمعها",
    "مقارنة حالتين يتغيّر فيهما عامل واحد مع ثبات العوامل الأخرى",
    "الكمية، ووحدتها، وعلاقتها بالكميات الأخرى",
  ],
  chemistry: [
    "ربط السلوك المشاهَد للمادة بما يجري بين جسيماتها",
    "مقارنة خواص المواد عند تحديد شروط المقارنة",
    "الخاصية، وتفسيرها، والظروف المؤثرة فيها",
  ],
  geology: [
    "وصف الخصائص المميزة للعينة أو الظاهرة",
    "ربط الصفات الظاهرة بظروف التكوّن والتغير",
    "الخاصية، والدليل، والتفسير المحتمل",
  ],
};
function source(s, t) {
  const k = s.id + s.grade;
  if (s.activity?.title === t[0])
    return s.id === "english"
      ? "Kuwaiti Books, Grade " + s.grade + ", Semester 1, “" + t[0] + "”."
      : "كويتي بوكس، " +
          s.name +
          "، الصف " +
          s.grade +
          "، الفصل الأول، «" +
          t[0] +
          "».";
  if (s.id === "english")
    return (
      "Kuwaiti Books, English study notes, Grade " +
      s.grade +
      ", Semester 1, “" +
      t[0] +
      "”."
    );
  const label =
    k === "biology12"
      ? "شرح الأحياء"
      : k === "maths12"
        ? "شرح الرياضيات وملخصها"
        : k === "physics12" || k === "chemistry12"
          ? "المراجعة السريعة لمادة " + s.name
          : "مذكرة " + s.name;
  return (
    "كويتي بوكس، " +
    label +
    "، الصف " +
    s.grade +
    "، الفصل الأول، درس «" +
    t[0] +
    "»."
  );
}
// The source lines for year 12 mathematics were prepared for video lessons.
// Keep the mathematical notes, but render them as student-facing report text.
// Scope the worked-example correction to its original axis; other subjects and
// review flags remain unchanged.
function maths12ReportLines(lesson, axis, lines) {
  if (lesson === "نظريات الاتصال" && axis === "اتصال تركيب الدوال") {
    return [
      "لتكن الدالة الخارجية f(x)=√(x²+7) والداخلية g(x)=x²-3. في التركيب f∘g نطبّق الداخلية أولاً، ثم الخارجية على ناتجها. عند x=0 يكون g(0)=-3، ومن ثم f(g(0))=√((-3)²+7)=√16=4. العدد سالب ثلاثة هو مدخل الدالة f، وليس ما تحت الجذر. تتصل الدالة المركبة عند النقطة إذا اتصلت الداخلية عندها واتصلت الخارجية عند قيمة الداخلية.",
    ];
  }
  return lines.map((line) =>
    line.replace(/\s*\(على الشاشة:\s*(.+)\)\.$/u, " خلاصة رياضية: $1."),
  );
}

export function material(s, t, which = "") {
  if (s.units) return literaryAxes(s, t, which);
  if (matchesBook(s, t)) return bookMaterial(which);
  if (t && s.activity?.title === t[0]) {
    const { page, passage, title } = s.activity;
    return !t[2][0][1] && (which === "" || which === "0")
      ? [{ i: 0, page, name: title, lines: [passage] }]
      : [];
  }
  const a = anchors[s.id + s.grade] || reviewed[s.id + s.grade];
  const direct =
    a && t && s.topics[a[0]] === t && (!a[4] || t[2][a[1]]?.[0] === a[4]);
  const entry = t && bank.get(key(s, t));
  if (!entry) return [];
  return entry.blocks.flatMap((lines, i) =>
    (which === "" || Number(which) === i) && !t[2][i][1] && lines.length
      ? [
          {
            name: t[2][i][0],
            lines: [
              ...(direct && a[1] === i ? [a[3]] : []),
              ...(s.id === "maths" && s.grade === 12
                ? maths12ReportLines(t[0], t[2][i][0], lines)
                : lines),
            ],
            i,
            page: direct && a[1] === i ? a[2] : null,
            origin: direct && a[1] === i ? a[5] : null,
          },
        ]
      : [],
  );
}

export function compose({
  s,
  t,
  which = "",
  kind = "report",
  count = 1,
  cap = Infinity,
  variant = 0,
  focus = "overview",
  notes = "",
  sources = "",
}) {
  const axes = material(s, t, which);
  if (!axes.length) return null;
  if (s.units)
    return literaryDraft({
      s,
      t,
      axes,
      kind,
      count,
      variant,
      focus,
      notes,
      sources,
    });
  if (matchesBook(s, t))
    return buildLesson({
      axes,
      t,
      count,
      variant,
      kind,
      focus,
      notes,
      sources,
    });
  const en = s.id === "english",
    full = which === "",
    selected = axes[0].name,
    subject = full ? t[0] : selected,
    project = kind === "project",
    research = kind === "research",
    alt = variant === 1,
    example = variant === 2;
  const questions = focus === "questions",
    practice = focus === "practice";
  let lead = full ? bank.get(key(s, t))?.lead : null;
  const [start, reason, columns] = method[s.id] || method.science;
  const used = new Set();
  const take = (str) => {
    if (!str || used.has(str)) return "";
    used.add(str);
    return str;
  };
  const parts = axes
    .map(({ name, lines, i, page, origin }) => {
      const order =
        (example || practice) && lines.length > 1 && !page
          ? [...lines.slice(1), lines[0]]
          : alt && lines.length >= 3
            ? [lines[0], ...lines.slice(2), lines[1]]
            : lines;
      return { name, i, page, origin, lines: uniq(order.map(take)) };
    })
    .filter((z) => z.lines.length);
  const limit = Math.min(
    cap,
    count === 1 ? (research || project ? 2 : 3) : count * 4,
  );
  const words = new Set(
    subject
      .replace(/[.,،:؟ـ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3),
  );
  const score = (p) =>
    (p.page ? 15 : 0) +
    p.name.split(/\s+/).filter((w) => words.has(w)).length * 3 +
    Math.min(1, p.lines[0].length / 95);
  if (parts.length > limit) parts.sort((a, b) => score(b) - score(a));
  const chosen = parts.slice(0, limit).sort((a, b) => a.i - b.i);
  const first = chosen[0],
    last = chosen.at(-1);
  const quote = (h) => (en ? "“" + h + "”" : "«" + h + "»");
  const pair =
    chosen.length === 1
      ? quote(first.name)
      : quote(first.name) + (en ? " and " : " و") + quote(last.name);
  const specific =
    which !== "" &&
    s.id === "english" &&
    s.grade === 12 &&
    selected === "Water";
  const activity =
    s.activity?.title === t[0] ? activityText[s.id + s.grade] : null;
  const intro =
    activity?.[0] ||
    (specific
      ? "A glass of water is easy to take for granted. The same supply must also support growing food, cleaning homes and running local businesses."
      : lead?.[0]) ||
    (en
      ? (full
          ? "The lesson on " + quote(subject) + " connects " + pair + "."
          : "The section on " +
            quote(subject) +
            " in " +
            quote(t[0]) +
            " shows how a word or an idea works in context.") +
        " " +
        (example
          ? "The examples below show how the meaning changes with the situation."
          : "The examples illustrate how the choice of words affects meaning.")
      : (full
          ? chosen.length === 1
            ? "يركز درس " + quote(subject) + " على " + pair + "."
            : "يجمع درس " + quote(subject) + " بين " + pair + "."
          : "يتناول هذا الجزء من درس " +
            quote(t[0]) +
            " محور " +
            quote(subject) +
            ".") +
        " " +
        (s.grade <= 4
          ? "تتضح الفكرة في الأمثلة الآتية."
          : (alt ? "لفهم هذه الصلة نبدأ من " : "يمكن تتبّع الفكرة من خلال ") +
            start +
            "."));
  const topic = quote(subject);
  let opening = project
    ? [
        en ? "Project aim" : "هدف المشروع",
        en
          ? "A set of illustrated study cards about " +
            topic +
            " connects each idea with a concrete example."
          : "تصميم لوحة تعليمية عن " + topic + " تعرض " + columns + ".",
      ]
    : research
      ? [
          en ? "Research question" : "سؤال البحث",
          en
            ? "How do examples from " +
              topic +
              " clarify the meaning and use of the main ideas?"
            : full
              ? "كيف تتضح فكرة " + topic + " من خلال دراسة " + pair + "؟"
              : "ما الذي تكشفه أمثلة " + topic + " في درس " + quote(t[0]) + "؟",
        ]
      : [en ? "Introduction" : "مقدمة", intro];
  const steps = project
    ? [
        en ? "Materials and method" : "الأدوات وطريقة التنفيذ",
        en
          ? "Paper, coloured pens and the study notes are enough. Each card has a term on one side and a sentence on the other. The cards are grouped by meaning."
          : "تُقسّم ورقة كبيرة بالقلم والمسطرة إلى ثلاثة أعمدة تمثل " +
            columns +
            ". تُنقل الأفكار الآتية إلى بطاقات صغيرة، ثم تُرتب البطاقات تحت عناوينها وتُربط بأسهم توضح العلاقة.",
      ]
    : research
      ? [
          en ? "Evidence and method" : "منهج البحث",
          en
            ? "The study compares examples in the course notes, identifies the words that carry the meaning and checks how they fit the context."
            : "يعتمد البحث على أمثلة الدرس في مواد كويتي بوكس، ويحللها من خلال " +
              start +
              "، ثم " +
              reason +
              ".",
        ]
      : null;
  const ending = last.lines.at(-1);
  const conclusion =
    activity?.[1] ||
    (specific
      ? "Water conservation starts with small, measurable changes. Fixing leaks and directing water to plant roots protect the same supply in different places."
      : lead?.[1]) ||
    (last.lines.length > 1 &&
    ending.length > 60 &&
    !/[?؟]|مثال محلول|^من أمثلة|^ل[ء-ي]|^من |^بسبب|^إذ |^و[ء-ي]|^أن |^إن |^الجواب|^مثال|^حيث/.test(
      ending,
    )
      ? last.lines.pop()
      : en
        ? "The examples in " +
          topic +
          " show why context matters. Reading the whole sentence helps a learner connect the wording to the intended meaning."
        : (full && chosen.length > 1
            ? "يربط الدرس بين " + pair + " من خلال "
            : "تتضح فكرة " + topic + " من خلال ") +
          reason +
          ".");
  const final = [
    en ? "Conclusion" : "الخاتمة",
    project
      ? (en
          ? "The finished cards make it possible to match each idea with its example. "
          : "تتيح اللوحة مقارنة الأفكار بأمثلتها في نظرة واحدة. ") + conclusion
      : conclusion,
  ];
  const ref = [
    en ? "References" : "المراجع",
    source(s, t) +
      chosen
        .filter((x) => x.page)
        .map((x) =>
          en
            ? " Textbook activity, PDF p. " + x.page + "."
            : " " +
              (x.origin || "نشاط من الكتاب") +
              "، صفحة الملف " +
              x.page +
              ".",
        )
        .join("") +
      (sources ? "\n" + sources : ""),
  ];
  const extra = notes ? [[en ? "My observations" : "ملاحظاتي", notes]] : [];
  const body = [];

  const max = count === 1 ? (steps ? 320 : 445) : count * 760;
  let size = 0;
  for (let j = 0; j < chosen.length; j++) {
    const p = chosen[j];
    let sentence = p.lines.shift();
    size += sentence.length;
    body.push([p.name, sentence]);
  }
  for (let round = 0; round < 4; round++) {
    for (const [i, p] of chosen.entries()) {
      if (!p.lines.length) continue;
      if (count === 1 && p.page && chosen.length > 1) continue;
      const more = p.lines[0];
      if (size + more.length <= max && (count > 1 || body[i][1].length < 170)) {
        body[i][1] += " " + p.lines.shift();
        size += more.length;
      }
    }
  }
  // A long single theme can be broken into paragraphs, never pad by repeating it.
  const blocks = [
    opening,
    ...(steps ? [steps] : []),
    ...body,
    ...extra,
    final,
    ref,
  ];
  if (count > 1 && lead && steps)
    blocks.splice(2, 0, [en ? "Background" : "خلفية الموضوع", intro]);
  if (count > 1)
    for (const b of body) {
      if (b[1].length < 270) continue;
      let seg = b[1].split(/(?<=\.)\s+(?=[^0-9])/u);
      if (seg.length > 1) {
        let j = Math.ceil(seg.length / 2);
        b[1] = seg.slice(0, j).join(" ");
        blocks.splice(blocks.indexOf(b) + 1, 0, ["", seg.slice(j).join(" ")]);
      }
    }
  if (alt) {
    for (const b of body)
      b[1] = "• " + b[1].replace(/\. (?=[A-Zء-ي])/g, ".\n• ");
    opening[0] = en
      ? project
        ? "Project brief"
        : research
          ? "Central question"
          : "Overview"
      : project
        ? "فكرة المشروع"
        : research
          ? "محور البحث"
          : "الفكرة الرئيسة";
  } else if (example) {
    body.forEach((b) => {
      b[0] = (en ? "In context — " : "تطبيقات وأمثلة · ") + b[0];
    });
    opening[0] = en
      ? project
        ? "Practical task"
        : research
          ? "Inquiry"
          : "Starting point"
      : project
        ? "نشاط تطبيقي"
        : research
          ? "السؤال الرئيس"
          : "مدخل تطبيقي";
  }
  if (questions) {
    for (const b of body) b[0] = question(b[0], s);
    if (!project && !research)
      opening[0] = en ? "Guiding question" : "السؤال الرئيس";
    if (!project && !research)
      opening[1] = en
        ? "How do the examples explain " + topic + "?"
        : "ما أهم الأفكار التي يوضحها درس " + topic + "؟";
  } else if (practice) {
    if (!project && !research)
      opening[0] = en ? "Practical task" : "مهمة تطبيقية";
    const task = en
      ? "Write a new sentence using " +
        quote(first.name) +
        ". Check its meaning against the example."
      : "أطبّق فكرة " +
        quote(first.name) +
        " عبر " +
        start +
        "، ثم أتحقق من عملي عبر " +
        reason +
        ".";
    if (steps)
      steps[1] = project
        ? (en ? "Use paper and a pen. " : "أستخدم ورقة وقلمًا. ") + task
        : task;
    else opening[1] = task;
  }
  let labels = chosen.slice(0, 3).map((p) => p.name);
  if (!full && t[0] === "الجهاز العصبي المركزي") {
    labels =
      [
        ["الأم الجافية", "الأم العنكبوتية", "الأم الحنون"],
        ["مسارات حسية صاعدة", "مراكز انعكاسية", "مسارات حركية هابطة"],
        ["المخ", "المخيخ", "جذع الدماغ"],
        ["تنظيم التنفس", "نقل الإحساس", "توازن الجسم"],
        ["الفص الجبهي", "الفص الجداري", "الفص القفوي"],
      ][Number(which)] || labels;
  }
  if (specific)
    labels = ["Drinking water", "Crop irrigation", "Water conservation"];
  return {
    blocks,
    labels,
    source: ref[1],
    figure: chosen.some((x) => x.page)
      ? { watani5: "waterRatio", science2: "roots", maths10: "areas" }[
          s.id + s.grade
        ]
      : undefined,
    textbook: chosen.some((x) => x.page && !x.origin),
    topic: labels.length === 1 ? t[0] : subject,
    shorter: () =>
      chosen.length > 1
        ? compose({
            s,
            t,
            which,
            kind,
            count,
            variant,
            focus,
            notes,
            sources,
            cap: chosen.length - 1,
          })
        : null,
    axis: chosen.map((x) => x.i),
    optional: body,
    count,
  };
}

function question(title, s) {
  if (/[?؟]$/.test(title)) return title;
  if (s.id === "english") return "What does “" + title + "” mean in context?";
  if (s.id === "french") return "Comment expliquer « " + title + " » ?";
  if (s.grade <= 4) return "ماذا أعرف عن «" + title + "»؟";
  return "كيف أشرح «" + title + "»؟";
}
// Only touch a verbatim generated body paragraph. Never replace manual text.
export function restyle(text, caret, data, s) {
  const start = text.lastIndexOf("\n", caret - 1) + 1;
  const stop = text.indexOf("\n", caret);
  const line = text.slice(start, stop < 0 ? text.length : stop);
  for (const [h, body] of data.optional) {
    for (let part of body.split("\n")) {
      const plain = part.replace(/^• /, "");
      const forms = [plain, "• " + plain, question(h, s) + " " + plain];
      const i = forms.indexOf(line);
      if (i < 0) continue;
      const next = forms[(i + 1) % forms.length];
      return {
        value: text.slice(0, start) + next + text.slice(start + line.length),
        start,
        end: start + next.length,
      };
    }
  }
  return null;
}

const activityText = {
  maths3: [
    "كيف أقرأ عددًا يتكوّن من ثلاث خانات؟ أبدأ من المئات ثم أنتقل إلى العشرات والآحاد.",
    "إذا بدّلت منزلة الرقم تغيّرت قيمته. فالرقم ٥ في ٢٥٤ يعني خمس عشرات، لكنه في ٢٤٥ يعني خمس وحدات.",
  ],
  maths8: [
    "كيف أعرف أن عددًا يقبل القسمة على ثلاثة قبل تنفيذ القسمة؟",
    "يحدد الاختبار قابلية القسمة، ويبيّن التحليل العوامل التي يتكوّن منها العدد. أتحقق من الناتج بضرب العوامل.",
  ],
  physics11: [
    "عند عودة مقعد العجلة الدوارة إلى نقطة الانطلاق، هل يعني ذلك أنه لم يقطع أي مسافة؟",
    "بعد دورة كاملة تساوي الإزاحة صفرًا لتطابق نقطة النهاية ونقطة البداية، أما المسافة فتعادل محيط دائرة كاملة.",
  ],
  chemistry11: [
    "كيف تتعادل الذرة وهي تحتوي جسيمات مشحونة؟",
    "ترجع محصلة الشحنة إلى الفرق بين عدد الشحنات الموجبة والسالبة. ولا يغيّر عدد النيوترونات هذا التوازن لأنها متعادلة الشحنة.",
  ],
  arabic11: [
    "كيف يسهم اختيار الألفاظ في حفظ كرامة الآخرين؟",
    "تحفظ الكلمة الطيبة علاقات الناس. ويتجلى ذلك عند تصحيح خطأ زميل بلطف بدل السخرية منه.",
  ],
  balagha11: [
    "هل يدل تشابه اللفظين في جملة واحدة على اتفاق معناهما؟",
    "يستند الجناس إلى التشابه الصوتي مع اختلاف المعنى. وإذا تكرر اللفظ بالمعنى نفسه كان تكرارًا لا جناسًا.",
  ],
  nahw11: [
    "كيف يغيّر دخول أداة النهي علامة إعراب الفعل المضارع؟",
    "نقارن بين «تسخرون» و«لا تسخروا». تثبت النون عند الرفع وتحذف عند الجزم، وتبقى واو الجماعة فاعلًا.",
  ],
  english5: [
    "How did children learn in Kuwait before modern schools? A comparison can start with the place where lessons took place.",
    "The classrooms and subjects have changed, but children still learn by listening, asking questions and practising with a teacher.",
  ],
};
