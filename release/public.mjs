import {reserveSlots} from "./ad-layout.mjs";
import {glyph} from "./catalog-icons.mjs";
import { metaDescription } from "./search-metadata.mjs";
const root = "https://kuwaitibooks.com";
const library = "https://elibrary.moe.edu.kw/StudentsLibrary";
const assets = PUBLIC_FILES;
const publisher = "pub-9486087451686381";
const adsTxt = "google.com, " + publisher + ", DIRECT, f08c47fec0942fa0\n";
const email =
  '<a dir="ltr" href="mailto:contact@kuwaitibooks.com">contact@kuwaitibooks.com</a>';
const pages = {
  "/about/": [
    "عن كويتي بوكس",
    [
      [
        "نحو تجربة تعليمية أذكى",
        "كويتي بوكس منصة تعليمية مستقلة تجمع ملخصات ومراجعات وبنوك أسئلة ونماذج اختبارات للمنهج الكويتي، مرتبة حسب الصف والمادة والمسار والفصل الدراسي، للقراءة والتنزيل دون تسجيل. لا تتبع المنصة وزارة التربية في دولة الكويت ولا تمثلها."
      ],
      [
        "المحتوى والتواصل",
        "جميع المذكرات ومواد المذاكرة من إعداد وتصميم شركة كويتي بوكس. نعمل على مراجعة المواد وتصحيحها وتوسيع تغطية المنهج. تظهر المواد المتاحة بالفعل في فهرس الموقع. للتصحيح أو الملاحظات تواصل عبر " + email + " أو <a href=\"/contact/\">صفحة التواصل</a>."
      ]
    ]
  ],
  "/cookies/": [
    "سياسة التخزين وملفات الارتباط",
    [
      [
        "التخزين الوظيفي",
        "يحفظ متصفحك تفضيل المظهر والمفضلة وآخر قراءة ورقم الصفحة باستخدام التخزين المحلي (Local Storage). تبقى هذه التفضيلات على جهازك ولا تُرسل إلى إدارة المنصة لتكوين ملف شخصي."
      ],
      [
        "التحليلات",
        "تستخدم إدارة كويتي بوكس عدادات إحصائية مجمعة على الخادم عبر Cloudflare D1 لقياس طلبات الصفحات وفتح الملفات والقراءة والتنزيل وروابط QR. ونحسب ظهور بانر الدرس والنقر عليه دون تتبّع فردي. لا تحتاج هذه العدادات إلى ملفات ارتباط تحليلية أو معرّف زائر فردي. عند الوصول من البحث نستخدم تخزينًا مؤقتًا في علامة التبويب لمدة ٣٠ دقيقة للحد من تكرار عدّ بدء القراءة، دون حفظ عبارة البحث أو عنوان الإحالة."
      ],
      [
        "الإعلانات وملفات الارتباط",
        "نجهّز Google AdSense، ولا تُحمّل شيفرة الإعلانات حاليًا. عند تشغيل الإعلانات مستقبلًا، قد تستخدم Google وموردو الإعلانات المسموح لهم ملفات ارتباط أو تقنيات مماثلة وفق المعاملة العمرية للأطفال وضوابط الموافقة وحماية القاصرين الموضحة في سياسة الخصوصية. لن تُفعّل الإعلانات قبل إعداد هذه الضوابط."
      ],
      [
        "التحكم في الخيارات",
        "يمكنك منع ملفات الارتباط أو حذف بيانات الموقع من إعدادات المتصفح، وقد تفقد المفضلة والمظهر وآخر قراءة. يمكنك إدارة اختيارات Google من <a href=\"https://myadcenter.google.com/\" rel=\"external noreferrer\">مركز إعلاناتي</a>، وخيارات الموردين المشاركين عبر <a href=\"https://optout.aboutads.info/\" rel=\"external noreferrer\">خيارات الإعلانات</a>. راجع <a href=\"/privacy/\">سياسة الخصوصية</a>."
      ]
    ]
  ],
  "/rights/": [
    "حقوق النشر وطلبات الإزالة",
    [
      [
        "حقوق المذكرات ومواد المذاكرة",
        "جميع المذكرات ومواد المذاكرة، المنشورة منها وغير المنشورة، من صنع شركة كويتي بوكس بالكامل، وجميع حقوقها محفوظة للشركة. يُسمح بقراءتها وتنزيلها للمذاكرة الشخصية. لا يجوز استخدامها تجارياً، ومن ذلك بيعها أو طباعتها للبيع أو إعادة نشرها بمقابل، إلا بإذن كتابي من الشركة. وسنقاضي كل من يخالف ذلك وفق القانون الكويتي، ومنه قانون حقوق المؤلف والحقوق المجاورة رقم 75 لسنة 2019. لطلب الإذن: " + email + "."
      ],
      [
        "طلبات الإزالة",
        "إذا كنت صاحب حق أو ممثله ورأيت مادة تنتهك حقوقك، راسل " + email + " مع اسمك وصفتك، ورابط المادة المحدد، وما يثبت حقك أو تفويضك، وإقرار بصحة المعلومات. لا ترسل بيانات شخصية لا تلزم لإثبات الطلب."
      ],
      [
        "المراجعة والإجراء",
        "نستهدف إخفاء المادة مؤقتًا خلال ثلاثة أيام عمل من استلام طلب مكتمل وقابل للتحقق عند وجود أساس معقول للشكوى، ثم نبلغ مقدم الطلب بالقرار بعد المراجعة. قد نطلب استكمال المعلومات اللازمة للتحقق."
      ]
    ]
  ],
  "/method/": [
    "كيف نراجع المذكرات؟",
    [
      [
        "المادة والطبعة",
        "نتحقق من اسم المادة والصف والمسار والفصل الدراسي، ونراجع عناوين الوحدات وترتيب الموضوعات وأسئلة التدريب.",
      ],
      [
        "الحقوق والمحتوى",
        "نراجع إذن النشر والمصدر ووضوح الصفحات، ونعمل على مراجعة الإصدارات وتحديثها.",
      ],
      [
        "التجربة والتصحيح",
        "نختبر فتح الملف والتنقّل بين صفحاته وتنزيله. إذا لاحظت خطأً يمكنك إبلاغنا باسم الملف والطبعة ورقم الصفحة من خلال <a href='/contact/'>صفحة التواصل</a>.",
      ],
    ],
  ],
  "/contact/": [
    "تواصل معنا",
    [
      [
        "فريق كويتي بوكس",
        "للاستفسارات والملاحظات وطلبات الخصوصية وحقوق النشر، راسلنا عبر " +
          email +
          ".",
      ],
      [
        "ماذا أكتب في الرسالة؟",
        "اذكر الموضوع في العنوان. عند الإبلاغ عن خطأ في مادة دراسية، اذكر الصف والمادة والطبعة ورقم الصفحة إن توفرت. لا ترسل رقمًا مدنيًا أو كلمة مرور أو مستندًا شخصيًا.",
      ],
      [
        "خدمات خارجية",
        "إن كان سؤالك يتعلق بمكتبة الطالب التابعة لوزارة التربية، استخدم قنوات التواصل الموضّحة في موقعها.",
      ],
    ],
  ],
  "/privacy/": [
    "سياسة الخصوصية",
    [
      [
        "المالك والتواصل",
        "المالك والمشغّل: شركة كويتي بوكس. للاستفسارات وطلبات الخصوصية، راسل " + email + "."
      ],
      [
        "التصفح دون حساب",
        "لا نطلب تسجيلًا أو بيانات شخصية لقراءة المواد أو تنزيلها. ولا ننشئ حسابات أو ملفات شخصية للطلاب. يحفظ المتصفح المظهر والمفضلة وآخر قراءة على جهازك."
      ],
      [
        "البيانات التقنية",
        "تستضيف Cloudflare الموقع وتعالج بيانات الاتصال اللازمة لتشغيله وحمايته، مثل عنوان IP ووقت الطلب ومعلومات الجهاز والمتصفح والصفحات المطلوبة. قد تتم المعالجة خارج الكويت. يستخدم نظام الحد من إساءة البلاغات عنوان الاتصال للحد من الطلبات."
      ],
      [
        "تحليلات إدارة المنصة",
        "تستخدم إدارة كويتي بوكس نظام إحصاءات داخليًا عبر Cloudflare D1 لعد طلبات الصفحات وفتح الملفات وبدء القراءة وطلبات التنزيل واستجاباتها، حسب اليوم والمادة والصف والمسار حيث ينطبق. نقيس أيضًا عدد الزيارات الواردة من محركات البحث التي ظهرت فيها صفحة من المذكرة على الشاشة، بصورة مجمعة حسب يوم الوصول. لا نرسل عبارة البحث أو رابط الإحالة ضمن هذا القياس. نحسب ظهور بانر الدرس عند عرض نصفه على الأقل لمدة ثانية متصلة، ونحسب نقرات فتح الدرس. هذه أعداد مجمّعة على موقعنا وليست مشاهدات يوتيوب. عند فتح الدرس تنتقل إلى يوتيوب وتسري سياسة الخصوصية الخاصة به. تجمع إحصاءات QR الطلبات حسب اليوم والوجهة. لا تخزن هذه العدادات هوية الطالب أو عنوان IP أو معرفات جلسة أو ملفات ارتباط تحليلية، ولا تمثل عدد الأشخاص الفريدين."
      ],
      [
        "مختبر الطالب",
        "تتم معالجة اسم الطالب والشعبة والنص والصورة وإنشاء الملفات داخل المتصفح، ولا يرسل المختبر هذه البيانات إلى الخادم. نقيس بصورة مجمعة فقط عدد مرات فتح المختبر والتوليد والتصدير والتقييم حسب اليوم والصف والمادة ونوع المستند وصيغة الملف، دون اسم أو شعبة أو نص موضوع أو صورة أو محتوى مستند. يحترم هذا القياس إشارات منع التتبع GPC وDNT. راجع محتوى المستند قبل مشاركته، واحفظ مسودتك قبل مغادرة الصفحة."
      ],
      [
        "المراسلات والبلاغات",
        "عند مراسلتنا عبر البريد نستقبل عنوان المرسل ونص الرسالة والمرفقات التي يختار إرسالها عبر مزودي البريد. نستخدمها للرد ومعالجة الطلب فقط. عند توافر زر البلاغ في القارئ، يرسل مرجع الملف ورقم الصفحة ونوع المشكلة دون طلب اسم أو بريد. نحتفظ بالمراسلات والبلاغات للمدة اللازمة لمعالجة الطلب والالتزامات القانونية وأمن الخدمة، وقد تبقى نسخ احتياطية إلى حين انتهاء دورة الاحتفاظ بها. لا توجد حاليًا مدة موحدة محددة لجميع المراسلات والبلاغات."
      ],
      [
        "الخصوصية والإعلانات",
        "نجهّز Google AdSense لإعلانات مستقبلية، ولا تُحمّل شيفرة الإعلانات حاليًا. تستخدم Google وموردو الإعلانات الخارجيون في خدمات الإعلان ملفات ارتباط، وقد يعتمد الإعلان المخصص على زيارات سابقة لهذا الموقع أو مواقع أخرى حيث يسمح بذلك. قد تُستخدم إشارات الويب وعناوين IP وتقنيات مماثلة لعرض الإعلانات وقياسها ومنع الاحتيال. عند تفعيل الإعلانات هنا سنطلب المعاملة العمرية للأطفال لكل طلب إعلاني دون تخصيص أو إعادة استهداف، ونطبق ضوابط الموافقة المطلوبة قبل التشغيل. اقرأ <a href=\"https://policies.google.com/technologies/partner-sites\" rel=\"external noreferrer\">كيفية استخدام Google لبيانات المواقع الشريكة</a>."
      ],
      [
        "اختيارات الإعلانات والموافقة",
        "يمكنك إدارة اختيارات Google من <a href=\"https://myadcenter.google.com/\" rel=\"external noreferrer\">مركز إعلاناتي</a> وخيارات بعض الموردين من <a href=\"https://optout.aboutads.info/\" rel=\"external noreferrer\">خيارات الإعلانات</a>. راجع <a href=\"/cookies/\">سياسة التخزين وملفات الارتباط</a>. لن تُشغّل الإعلانات قبل إعداد الحماية والمعاملة العمرية والموافقة اللازمة والتحقق منها."
      ],
      [
        "حماية الأطفال والطلاب",
        "لا نجمع عمدًا بيانات شخصية ممن هم دون 18 عامًا دون موافقة خطية من ولي الأمر. لا ترسل بيانات الطالب الشخصية أو رقمه المدني أو مستنداته. إذا علمنا باستلام بيانات شخصية من قاصر دون الموافقة اللازمة، نعمل على حذفها ما لم يلزم الاحتفاظ بها قانونًا. يمكن لولي الأمر طلب ذلك عبر " + email + "."
      ],
      [
        "المشاركة والأمان",
        "لا نبيع البيانات الشخصية. نقصر مشاركتها على مزودي الخدمات اللازمين للتشغيل والحماية والبريد، أو عند وجوب الإفصاح قانونًا. نستخدم ضوابط الوصول وحماية الخدمة، ولا يمكن ضمان الأمان المطلق."
      ],
      [
        "حقوقك وطلبات الخصوصية",
        "يمكنك طلب الاطلاع على بياناتك التي نحتفظ بها أو تصحيحها أو حذفها عبر " + email + "، مع التحقق المناسب من الطلب ومراعاة الالتزامات القانونية. تسري سياسات الجهات الخارجية عند الانتقال إلى مواقعها."
      ]
    ]
  ],
  "/terms/": [
    "شروط الاستخدام",
    [
      [
        "استقلال المنصة",
        "كويتي بوكس منصة تعليمية مستقلة لا تتبع وزارة التربية في دولة الكويت ولا تمثلها."
      ],
      [
        "المحتوى التعليمي",
        "المواد للمساعدة في المذاكرة، ولا تغني عن الكتاب المدرسي وتعليمات المعلم. نجتهد في الدقة والمراجعة، ولا نضمن خلو المحتوى من الخطأ أو مطابقته لأي اختبار."
      ],
      [
        "الاستخدام الشخصي والحقوق",
        "المذكرات ومواد المذاكرة، المنشورة وغير المنشورة، ملك لشركة كويتي بوكس. يُسمح باستخدامها للمذاكرة الشخصية غير التجارية. يُمنع استخدامها تجارياً أو إعادة نشرها إلا بإذن كتابي من الشركة، وسنقاضي كل من يخالف ذلك وفق القانون الكويتي. راجع <a href=\"/rights/\">حقوق النشر وطلبات الإزالة</a>."
      ],
      [
        "الاستخدام المقبول",
        "يُمنع تعطيل الموقع أو إساءة استخدامه أو سحب محتواه آليًا على نحو غير مصرح به أو التحايل على ضوابط الحماية. لا يشمل ذلك الفهرسة المشروعة المسموح بها وفق تعليمات الموقع."
      ],
      [
        "التعديلات والقانون",
        "قد نحدّث هذه الشروط ويظهر تاريخ آخر تحديث أعلى الصفحة. تخضع الشروط للقوانين المعمول بها في دولة الكويت، دون الإخلال بالحقوق التي لا يجوز استبعادها قانونًا."
      ],
      [
        "التواصل",
        "للتصحيح أو الاستفسار راسل " + email + " أو استخدم <a href=\"/contact/\">صفحة التواصل</a>."
      ]
    ]
  ],
};
const updatedPolicyPaths = new Set(["/privacy/", "/cookies/", "/terms/", "/rights/", "/about/"]);
const policyUpdate = path => ["/privacy/", "/cookies/"].includes(path)
  ? '<p class="policy-date">آخر تحديث: <time datetime="2026-12-31">31 ديسمبر 2026</time></p>'
  : '<p class="policy-date">آخر تحديث: <time datetime="2026-12-30">30 ديسمبر 2026</time></p>';
const cta =
  '<a class="cta" href="' +
  library +
  '" rel="external noreferrer">مكتبة الطالب بوزارة التربية <span aria-hidden="true">↖</span></a>';
const home = `<section class="hero"><div><p class="tag">المعرفة أقرب إليك</p><h1>كتب المنهج الكويتي</h1>
<p class="intro">نراجع الكتب والطبعات قبل إتاحتها هنا. تقدر الآن تبحث عن كتابك في مكتبة الطالب التابعة لوزارة التربية.</p>
${cta}<small>رابط خارجي يفتح موقع الوزارة</small></div>
<img class="art" src="/art/kuwait-book-480.webp" srcset="/art/kuwait-book-480.webp 480w, /art/kuwait-book-880.webp 880w" sizes="(max-width:720px) 260px, 430px" width="880" height="579" alt="" fetchpriority="high"></section>
<section class="steps"><h2>كيف تلقى كتابك في مكتبة الطالب؟</h2>
<ol><li><b>١</b><div><h3>اختَر مرحلتك</h3><p>حدّد نوع التعليم والمرحلة الدراسية.</p></div></li>
<li><b>٢</b><div><h3>حدّد الصف والمادة</h3><p>اختَر صفّك ثم المادة والفصل الدراسي.</p></div></li>
<li><b>٣</b><div><h3>اضغط على بحث</h3><p>افتح قسم الكتب الدراسية وتحقّق من الطبعة.</p></div></li></ol></section>`;
const attr = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
// Google-supported vignette opt-out for reading and download links.
const protectStudyLinks = (markup) =>
  markup.replace(/<a\b[^>]*\shref=(["'])([^"']+)\1[^>]*>/gi, (tag, quote, href) => {
    const protectedPath = /^(?:\/(?:download|preview|pdf)\/|\/books\/\d+(?:\/|[?#]|$)|\/study\/[^/?#]+\/[^/?#]+\/)/.test(href);
    const resume = /\bid=["']resume-link["']/.test(tag);
    return (protectedPath || resume) && !/\bdata-google-vignette=/.test(tag)
      ? tag.slice(0, -1) + ' data-google-vignette="false">'
      : tag;
  });
export const information = Object.keys(pages);
export function html(path, view, allowIndex = false) {
  const page = pages[path];
  const title =
    view?.title ??
    page?.[0] ??
    (path === "/" ? "كتب المنهج الكويتي" : "الصفحة غير موجودة");
  const article = page
    ? page[1].map(([heading, p]) => `<h2>${heading}</h2><p>${p}</p>`).join("")
    : "<p>تأكّد من العنوان أو ارجع إلى الصفحة الرئيسية.</p>";
  const body = view ? view.main : path === "/" ? home : `<article><a class="info-back" href="/">${glyph("house")}الرئيسية</a><h1>${glyph(({"/":"house","/study/":"library-big","/favorites/":"bookmark","/method/":"book-open-check","/contact/":"mail","/about/":"info","/privacy/":"shield-check","/terms/":"scroll-text","/cookies/":"cookie","/rights/":"copyright"})[path]||"info")}${title}</h1>${updatedPolicyPaths.has(path) ? policyUpdate(path) : ""}${article}</article>`;
  return protectStudyLinks(`<!doctype html><html lang="ar-KW" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${path === "/" ? '<meta name="google-adsense-account" content="ca-' + publisher + '">' : ""}<title>${attr(title)} | كويتي بوكس</title><meta name="robots" content="${(view?.index || (allowIndex && page)) ? "index, follow" : "noindex"}"><meta name="description" content="${attr(view?.description || metaDescription(path) || "مذكرات وملخصات ونماذج اختبارات للمنهج الكويتي حسب الصف والمادة، قراءة وتنزيل PDF.")}"><link rel="canonical" href="${attr(view?.canonical || root + path)}">${view?.structured ? view.structured.map(data => '<script type="application/ld+json">' + JSON.stringify(data).replaceAll("<", "\\u003c") + "</script>").join("") : ""}<link rel="preload" as="font" type="font/woff2" href="/400.woff2" crossorigin><link rel="preload" as="font" type="font/woff2" href="/700.woff2" crossorigin><link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" type="image/x-icon"><link rel="icon" href="/favicon-96x96.png" sizes="96x96" type="image/png"><link rel="icon" href="/favicon.png" sizes="192x192" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180"><link rel="stylesheet" href="/site.css"><script src="/theme.js"></script>${view ? '<link rel="stylesheet" href="/study.css"><script type="module" src="/student.js"></script>' : ""}${view?.script?.startsWith("/student-lab/lab.js") ? '<link rel="stylesheet" href="/student-lab/lab.css?v=curriculum2">' : ""}${view?.script === "/lessons.js" ? '<link rel="stylesheet" href="/lessons.css?v=cover1">' : ""}${view?.script === "/continuous.js" ? '<link rel="stylesheet" href="/continuous.css">' : ""}${view?.script ? '<script type="module" src="' + (view.script === "/lessons.js" ? "/lessons.js?v=cover1" : view.script) + '"></script>' : ""}</head>
<body><a href="#main" class="skip">انتقل للمحتوى</a><header><div class="wrap bar top"><a class="logo" href="/"><img width="164" height="54" src="/brand/horizontal.svg" alt="كويتي بوكس"><img width="164" height="54" src="/brand/horizontal-reverse.svg" alt="كويتي بوكس"></a>
<nav aria-label="القائمة الرئيسية">${view ? '<a href="/">' + glyph("house") + 'الرئيسية</a><a href="/study/">' + glyph("library-big") + 'المذكرات</a><a href="/student-lab/">' + glyph("pen-line") + 'مختبر الطالب</a><a href="/favorites/">' + glyph("bookmark") + 'المفضلة</a>' : ""}<a href="/method/">${glyph("book-open-check")}طريقة المراجعة</a><a href="/contact/">${glyph("mail")}تواصل معنا</a></nav><button id="theme" aria-label="الوضع الليلي" aria-pressed="false"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z"/></svg></button></div></header>
<main id="main" class="wrap">${view || page || path === "/" ? reserveSlots(path, body) : body}</main>
<footer><div class="wrap bar"><span>كويتي بوكس | نحو تجربة تعليمية أذكى.</span><nav aria-label="روابط إضافية"><a href="/about/">${glyph("info")}عن المنصة</a><a href="/privacy/">${glyph("shield-check")}الخصوصية</a><a href="/terms/">${glyph("scroll-text")}شروط الاستخدام</a><a href="/cookies/">${glyph("cookie")}التخزين</a><a href="/rights/">${glyph("copyright")}حقوق النشر</a><a href="/contact/">${glyph("mail")}التواصل</a></nav></div></footer></body></html>`);
}
const mime = {
  css: "text/css",
  js: "text/javascript",
  woff2: "font/woff2",
  webp: "image/webp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  png: "image/png",
};
export default {
  fetch(request, env = {}) {
    const u = new URL(request.url),
      path = u.pathname;
    const headers = {
      "Content-Security-Policy":
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    };
    const send = (status, body = null, type = "text/html; charset=utf-8") =>
      new Response(request.method === "HEAD" ? null : body, {
        status,
        headers: { ...headers, "Content-Type": type },
      });
    if (!["kuwaitibooks.com", "www.kuwaitibooks.com"].includes(u.host))
      return send(403);
    if (/^\/(admin|console|api\/v1\/admin)/i.test(path)) return send(403);
    if (!["GET", "HEAD"].includes(request.method)) return send(405);
    if (u.origin !== root) {
      headers.Location = root + path;
      return send(308);
    }
    if (path === "/ads.txt") return send(200, adsTxt, "text/plain; charset=utf-8");
    if (path === "/robots.txt")
      return send(
        200,
        "User-agent: *\nDisallow: /\n",
        "text/plain; charset=utf-8",
      );
    if (path === "/sitemap.xml")
      return send(
        200,
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
        "application/xml",
      );
    if (Object.hasOwn(assets, path)) {
      headers["Cache-Control"] = "public, max-age=3600";
      if (
        env.ENVIRONMENT === "production" &&
        env.SEO_PUBLIC === "true" &&
        !u.search &&
        ["/favicon.ico", "/favicon.png", "/favicon-96x96.png", "/apple-touch-icon.png", "/brand/micro.svg"].includes(path)
      ) headers["X-Robots-Tag"] = "index, follow";
      return send(
        200,
        Uint8Array.from(atob(assets[path]), (c) => c.charCodeAt(0)),
        mime[path.split(".").pop()],
      );
    }
    if (path === "/" || Object.hasOwn(pages, path)) {
      const index = path !== "/" && !u.search && env.ENVIRONMENT === "production" && env.SEO_PUBLIC === "true";
      if (index) headers["X-Robots-Tag"] = "index, follow";
      return send(200, html(path, undefined, index));
    }
    if (Object.hasOwn(pages, path + "/")) {
      headers.Location = root + path + "/";
      return send(308);
    }
    if (path.startsWith("/api/") || path.startsWith("/books/"))
      return send(404);
    return send(404, html("/404/"));
  },
};
