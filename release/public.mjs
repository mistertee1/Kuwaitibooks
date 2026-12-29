const root = "https://kuwaitibooks.com";
const library = "https://elibrary.moe.edu.kw/StudentsLibrary";
const assets = PUBLIC_FILES;
const publisher = "pub-9486087451686381";
const adsTxt = "google.com, " + publisher + ", DIRECT, f08c47fec0942fa0\n";
const email =
  '<a dir="ltr" href="mailto:contact@kuwaitibooks.com">contact@kuwaitibooks.com</a>';
const pages = {
  "/about/": ["عن كويتي بوكس", [["نحو تجربة تعليمية أذكى", "منصة تعليمية مستقلة تجمع الكتب والمذكرات وفهرس دروس الفيديو حسب الصف والمادة."]]],
  "/cookies/": [
    "التخزين والإعلانات",
    [
      ["التخزين على جهازك", "نستخدم التخزين المحلي لحفظ المظهر والمفضلة وآخر قراءة. يمكنك مسح هذه البيانات من إعدادات متصفحك، وقد يؤدي ذلك إلى فقد تفضيلاتك المحفوظة."],
      ["الإعلانات وملفات الارتباط", "نجهّز إثبات ملكية الموقع لدى Google AdSense. لا تُحمّل شيفرة الإعلانات في الإصدار الحالي. عند تشغيل الإعلانات مستقبلًا، قد تستخدم Google وموردو الإعلانات الخارجيون ملفات تعريف الارتباط وتقنيات مماثلة لعرض الإعلانات وقياسها ومنع الاحتيال، وذلك وفق ضوابط الخصوصية والموافقة وحماية القاصرين."],
      ["التحكم في الخيارات", 'يمكن التحكم في ملفات الارتباط من المتصفح، وفي تخصيص إعلانات Google عبر <a href="https://myadcenter.google.com/" rel="external noreferrer">مركز إعلاناتي</a>، كما يوفر <a href="https://optout.aboutads.info/" rel="external noreferrer">برنامج خيارات الإعلانات</a> خيارات لبعض الموردين المشاركين. لن نفعّل الإعلانات قبل إعداد آلية الموافقة حيث تلزم. انظر <a href="/privacy/">سياسة الخصوصية</a>.'],
    ],
  ],
  "/rights/": ["حقوق النشر", [["حقوق المواد", "تبقى حقوق المواد لأصحابها. للتصحيح أو طلب إزالة مادة، تواصل معنا عبر صفحة التواصل مع رابط المادة."]]],

  "/method/": [
    "كيف نراجع الكتب؟",
    [
      [
        "المادة والطبعة",
        "نطابق اسم الكتاب والصف والمسار والفصل مع بيانات الطبعة. وإذا كان الكتاب في جزأين نتحقق من الأجزاء والصفحات قبل إتاحته.",
      ],
      [
        "الحقوق والمحتوى",
        "نراجع إذن النشر والمصدر ووضوح الصفحات، ونعمل على مراجعة الإصدارات وتحديثها.",
      ],
      [
        "التجربة والتصحيح",
        "نختبر فتح الكتاب والتنقّل بين صفحاته وتنزيله. إذا لاحظت خطأً يمكنك إبلاغنا باسم الكتاب والطبعة ورقم الصفحة من خلال <a href='/contact/'>صفحة التواصل</a>.",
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
        "تصفّح دون حساب",
        "واجهة الطلاب لا تتطلب تسجيلًا ولا تجمع ملفات شخصية للطلاب. لا نستخدم إعلانات أو أدوات تتبّع تسويقي هنا. يُخزّن تفضيل المظهر وآخر صفحة قرأتها على جهازك ويمكن حذفه بمسح بيانات الموقع.",
      ],
      [
        "الخصوصية والإعلانات",
        'نجهّز خدمة Google AdSense لإعلانات مستقبلية؛ لا تُحمّل شيفرة الإعلانات حاليًا. عند تفعيل الخدمة، قد تستخدم Google وموردون خارجيون ملفات تعريف الارتباط أو إشارات الويب أو عناوين IP أو معرّفات الأجهزة لعرض الإعلانات وقياس أدائها ومنع الاحتيال. وتتيح تقنيات الإعلانات، حيث يُسمح بالتخصيص، استخدام معلومات الزيارات السابقة لهذا الموقع أو مواقع أخرى لاختيار الإعلانات. لا نسمح باستهداف الطلاب القاصرين بناءً على اهتماماتهم أو إعادة استهدافهم. اقرأ <a href="https://policies.google.com/technologies/partner-sites" rel="external noreferrer">كيف تستخدم Google معلومات المواقع الشريكة</a>.',
      ],
      [
        "اختيارات الإعلانات والموافقة",
        'يمكن إيقاف تخصيص إعلانات Google من <a href="https://myadcenter.google.com/" rel="external noreferrer">مركز إعلاناتي</a>، وإدارة خيارات بعض الموردين عبر <a href="https://optout.aboutads.info/" rel="external noreferrer">برنامج خيارات الإعلانات</a>، والتحكم في ملفات الارتباط من المتصفح. قبل التشغيل، سنحدد الموردين الفعليين ونراجع سياسة البيانات ونهيئ إدارة الموافقة حيث تلزم. راجع <a href="/cookies/">سياسة التخزين والإعلانات</a>.',
      ],
      [
        "حماية الأطفال والطلاب",
        "المنصة تعليمية وتشمل صفوفًا يدرس فيها الأطفال. لا نطلب حسابًا أو تاريخ ميلاد أو رقمًا مدنيًا للتصفح، ولا نستخدم الإحصاءات المجمعة لتكوين ملفات شخصية إعلانية للطلاب. قبل تشغيل الإعلانات سنطبق المعالجة المناسبة للمحتوى الموجه للقاصرين، ونمنع الإعلانات المخصصة وإعادة الاستهداف لهم، ونراجع ملاءمة الإعلانات ومتطلبات الموافقة. يمكن لولي الأمر التواصل معنا للاستفسار أو طلب المساعدة.",
      ],
      [
        "الاتصال بالموقع",
        "تستضيف Cloudflare الموقع وتعالج بيانات الاتصال مثل عنوان الشبكة ووقت الطلب لتوفير الخدمة والحماية. قد تتم المعالجة خارج الكويت. عند تفعيل إحصاءات الاستخدام، نجمع أعداد طلبات الصفحات وفتح الملفات والقراءة والتنزيل حسب اليوم والمادة دون تعريف الطالب. يرسل البلاغ نوع المشكلة ورقم الصفحة ومرجع الملف فقط. عند تفعيل إحصاءات الباركود، نحصي طلبات الروابط المخصصة يوميًا حسب الصف والمادة دون تخزين هوية الطالب أو عنوان الشبكة أو ملفات تعريف الارتباط في هذه الإحصاءات. لا تعني الأعداد عدد أشخاص فريدين.",
      ],
      [
        "البريد والروابط الخارجية",
        "عند مراسلتنا يصل عنوانك ونص الرسالة إلى فريق الموقع عبر خدمة توجيه البريد. نستخدمهما لمعالجة طلبك. تجنّب إرسال بيانات الطلاب الشخصية. تسري سياسات الجهات الأخرى عند الانتقال إلى مواقعها.",
      ],
      [
        "طلبات الخصوصية",
        "للاستفسار عن بيانات رسالتك أو طلب تصحيحها أو حذفها تواصل عبر " +
          email +
          ".",
      ],
    ],
  ],
  "/terms/": [
    "شروط الاستخدام",
    [
      [
        "عن الخدمة",
        "كويتي بوكس منصة تعليمية مستقلة. يتيح الموقع الكتب المدرسية ومواد المذاكرة حسب الصف والمادة وروابط لمكتبة الطالب الخارجية. لا تمثل المنصة وزارة التربية الكويتية.",
      ],
      [
        "حقوق النشر",
        "تبقى حقوق المواد والعلامات لأصحابها. الإشارة إلى مادة خارجية لا تمنح حق إعادة نشرها. لطلب تصحيح أو إزالة، اذكر الرابط والسبب وأرسل طلبك إلى " +
          email +
          ".",
      ],
      [
        "استخدام الموقع",
        "استخدم الخدمة للأغراض التعليمية المشروعة واحترم خصوصية الآخرين. انتبه إلى شروط المواقع الخارجية قبل استخدام خدماتها.",
      ],
    ],
  ],
};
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
export function html(path, view) {
  const page = pages[path];
  const title =
    view?.title ??
    page?.[0] ??
    (path === "/" ? "كتب المنهج الكويتي" : "الصفحة غير موجودة");
  const article = page
    ? page[1].map(([heading, p]) => `<h2>${heading}</h2><p>${p}</p>`).join("")
    : "<p>تأكّد من العنوان أو ارجع إلى الصفحة الرئيسية.</p>";
  return protectStudyLinks(`<!doctype html><html lang="ar-KW" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${path === "/" ? '<meta name="google-adsense-account" content="ca-' + publisher + '">' : ""}<title>${attr(title)} | كويتي بوكس</title><meta name="robots" content="${view?.index ? "index, follow" : "noindex"}"><meta name="description" content="${attr(view?.description || "كويتي بوكس، كتب ومذكرات المنهج الكويتي.")}"><link rel="canonical" href="${attr(view?.canonical || root + path)}">${view?.structured ? view.structured.map(data => '<script type="application/ld+json">' + JSON.stringify(data).replaceAll("<", "\\u003c") + "</script>").join("") : ""}<link rel="preload" as="font" type="font/woff2" href="/400.woff2" crossorigin><link rel="preload" as="font" type="font/woff2" href="/700.woff2" crossorigin><link rel="icon" href="/brand/micro.svg"><link rel="stylesheet" href="/site.css"><script src="/theme.js"></script>${view ? '<link rel="stylesheet" href="/study.css"><script type="module" src="/student.js"></script>' : ""}${view?.script ? '<script type="module" src="' + view.script + '"></script>' : ""}</head>
<body><a href="#main" class="skip">انتقل للمحتوى</a><header><div class="wrap bar top"><a class="logo" href="/"><img width="164" height="54" src="/brand/horizontal.svg" alt="كويتي بوكس"><img width="164" height="54" src="/brand/horizontal-reverse.svg" alt="كويتي بوكس"></a>
<nav aria-label="القائمة الرئيسية">${view ? '<a href="/">الرئيسية</a><a href="/books/">الكتب المدرسية</a><a href="/study/">المذكرات</a><a href="/videos/">دروس الفيديو</a><a href="/favorites/">المفضلة</a>' : ""}<a href="/method/">طريقة المراجعة</a><a href="/contact/">تواصل معنا</a></nav><button id="theme" aria-label="الوضع الليلي" aria-pressed="false"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z"/></svg></button></div></header>
<main id="main" class="wrap">${view ? view.main : path === "/" ? home : `<article><a href="/">→ الرئيسية</a><h1>${title}</h1>${article}</article>`}</main>
<footer><div class="wrap bar"><span>كويتي بوكس | نحو تجربة تعليمية أذكى.</span><nav aria-label="روابط إضافية"><a href="/about/">عن المنصة</a><a href="/privacy/">الخصوصية</a><a href="/terms/">شروط الاستخدام</a><a href="/cookies/">التخزين</a><a href="/rights/">حقوق النشر</a><a href="/contact/">التواصل</a></nav></div></footer></body></html>`);
}
const mime = {
  css: "text/css",
  js: "text/javascript",
  woff2: "font/woff2",
  webp: "image/webp",
  svg: "image/svg+xml",
};
export default {
  fetch(request) {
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
      return send(
        200,
        Uint8Array.from(atob(assets[path]), (c) => c.charCodeAt(0)),
        mime[path.split(".").pop()],
      );
    }
    if (path === "/" || Object.hasOwn(pages, path))
      return send(200, html(path));
    if (Object.hasOwn(pages, path + "/")) {
      headers.Location = root + path + "/";
      return send(308);
    }
    if (path.startsWith("/api/") || path.startsWith("/books/"))
      return send(404);
    return send(404, html("/404/"));
  },
};
