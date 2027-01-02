import {coverVideo, lessonCover} from "./lesson-cover.mjs";
import {lab} from "../student-lab/web/view.mjs";
import { lessons, lessonEvent } from "./lesson-store.mjs";
import { lessonBanners } from "./lesson-banner.mjs";
import {subjectIcon,badge,glyph as svg} from "./catalog-icons.mjs";
import { searchEvent } from "./search-events.mjs";
import { pairLink } from "./reviewed-pairs.mjs";
import { website, studyTrail } from "./search-metadata.mjs";
import { introduction } from "./study-pages.mjs";
import { isLayoutDemo, maybeAdLayout } from "./ad-layout.mjs";
import initial, { html, information } from "./public.mjs";
import {
  catalogue,
  files,
  ar,
  grades,
  tracks,
  subjects,
  editions,
} from "./study-model.mjs";
import { deliver } from "./study-delivery.mjs";
import { libraryResponse } from "./library.mjs";
import { videoView } from "./videos.mjs";
import { seoResponse, curriculum } from "./seo.mjs";
import { qrResponse } from "./qr-analytics.mjs";
import { studyTitle, subjectPath } from "./seo-titles.mjs";
const resources = STUDY_ASSETS;
const iconLink = (href, t, icon, cls = "") =>
  `<a class="action ${cls}" href="${href}">${svg(icon)}${t}</a>`;
const gradeName = (g) => "الصف " + grades[g];
const common = `<a href="/study/">أقسام المذاكرة</a>`;
const crumbs = (links) =>
  `<nav class="crumbs" aria-label="مسار الرجوع"><a href="/">الرئيسية</a>${links.map((item) => '<span aria-hidden="true">‹</span>' + item).join("")}</nav>`;
const subjectOptions = Object.entries(subjects)
  .filter(([value]) =>
    catalogue.some((s) => s.rows.some((r) => r.subject === value)),
  )
  .map(([value, name]) => [value, name]);
function picker(label, name, items, first) {
  return `<label>${label}<select id="pick-${name}" name="${name}"><option value="">${first}</option>${items.map(([id, text]) => `<option value="${id}">${text}</option>`).join("")}</select></label>`;
}
function filters(rows, inside) {
  const options = subjectOptions.filter(([id]) =>
    rows.some((r) => r.subject === id),
  );
  return `<div class="controls" id="filters">
 ${picker(
   "الصف",
   "grade",
   Object.keys(grades)
     .reverse()
     .filter((g) => rows.some((r) => String(r.grade) === g))
     .map((g) => [g, gradeName(g)]),
   "كل الصفوف",
 )}
 ${picker("المسار", "track", Object.entries(tracks), "كل المسارات")}
 ${picker("المادة", "subject", options, "كل المواد")}
 ${
   inside && rows.some((r) => r.choices.length > 1)
     ? picker(
         "النسخة",
         "version",
         [
           ["solved", editions.solved],
           ["unsolved", editions.unsolved],
         ],
         "كل النسخ",
       )
     : ""
 }
 <label class="search">بحث ${inside ? "داخل القسم" : "عن قسم أو مادة"}<input type="search" id="lookup" autocomplete="off" maxlength="65" placeholder="${inside ? "مثلاً أحياء" : "مثلاً بنك أسئلة الفيزياء"}"></label>
 <button class="reset" type="button" id="reset">مسح</button>
 </div><p aria-live="polite" class="summary" id="matches"></p>`;
}
const tiles = () =>
  `<div class="tile-list">${catalogue
    .map(
      (s) => `<a class="tile" data-key="${s.key}" href="/study/${s.key}/">
 <span class="badge study-icon">${svg(s.icon)}</span><span class="tile-text"><strong>${s.label}</strong><small>${s.hint}</small></span>
 <span class="count">${ar(s.count)} ملفًا</span>${svg("arrow-left")}</a>`,
    )
    .join("")}</div>`;
const home =
  (banners) => `<section class="landing-hero"><div class="coast"><img src="/art/kuwait-book-480.webp" srcset="/art/kuwait-book-480.webp 480w, /art/kuwait-book-880.webp 880w" sizes="(max-width:620px) 200px, 430px" width="880" height="579" alt="" fetchpriority="high"></div><div class="intro-copy"><p class="hero-tag">المعرفة أقرب إليك</p><h1>كل مذكراتك في مكان واحد</h1><p>تصفّح المنهج الكويتي واقرأ مذكراتك بسهولة.</p><form class="book-search" action="/study/" role="search">${svg("book-open")}<input type="search" name="q" maxlength="65" placeholder="شنو اللي تدور عليه؟" aria-label="ابحث عن مذكرة أو مادة"><button type="submit">بحث</button></form><div class="picks hero-actions">${iconLink("/study/", "المذكرات", "graduation-cap", "primary")}${iconLink("/grades", "الصفوف والمواد", "book-open")}</div></div></section>
<section id="resume" class="external" hidden><div><h2>آخر قراءة على هذا الجهاز</h2><strong id="resume-title"></strong><p id="resume-page"></p></div><div class="picks"><a class="action primary" id="resume-link" href="/">${svg("book-open")}متابعة القراءة</a><button class="action" id="resume-hide">إخفاء</button></div></section><section id="grades" class="shelf" aria-labelledby="grades-heading"><div class="line"><h2 id="grades-heading">اختَر صفّك</h2><a href="/grades">جميع الصفوف ${svg("arrow-left")}</a></div><div class="stages">${[
    ["الابتدائي", "primary", [1, 2, 3, 4, 5]],
    ["المتوسط", "middle", [6, 7, 8, 9]],
    ["الثانوي", "secondary", [10, 11, 12]],
  ].map(([stage, key, nums]) => `<section class="stage"><a href="/grades#${key}"><img class="stage-art" src="/art/${key}.webp" width="80" height="80" alt=""><h3>${stage}</h3>${svg("chevron-left")}</a><div>${nums.map((n) => `<a href="/grades/${n}" aria-label="الصف ${n}">${n}</a>`).join("")}</div></section>`).join("")}</div></section>
${banners}
<section class="shelf" aria-labelledby="study-heading"><div class="line"><h2 id="study-heading">المذكرات وأقسام المذاكرة</h2><a href="/study/">كل الأقسام ${svg("arrow-left")}</a><a href="/grades">المذكرات حسب الصف والمادة</a></div>${tiles()}</section>
<section class="external"><div><h2>تواصل معنا</h2><p>للاستفسارات أو طلب تصحيح مادة دراسية، تواصل مع فريق كويتي بوكس.</p></div><a class="action" href="/contact/">تواصل معنا</a></section>`;
const directory =
  () => `${crumbs(["أقسام المذاكرة"])}<div class="line"><h1>أقسام المذاكرة</h1><span>الفصل الدراسي الأول</span></div>
<p class="blurb">حدّد صفك ومادتك، ثم اختر قسمًا لعرض ملفاته.</p>${filters(
    catalogue.flatMap((s) => s.rows),
    false,
  )}${tiles()}`;
function sectionPage(s) {
  return `${crumbs([common, s.label])}<div class="line"><div class="section-title"><span class="badge">${svg(s.icon)}</span><h1>${s.label}</h1></div><span>الفصل الدراسي الأول</span></div>
 <p class="blurb">${s.hint}</p>${filters(s.rows, true)}
 <div id="groups" class="group-list" data-category="${s.key}">${s.rows
   .map(
     (
       row,
     ) => `<section class="course" data-grade="${row.grade}" data-track="${row.track}" data-subject="${row.subject}" data-model="${row.model}">
 <div class="course-head"><h2 class="subject-name">${subjectIcon(row.subject)}${row.title}</h2><p>${gradeName(row.grade)} · ${row.grade >= 11 ? tracks[row.track] : "الفصل الأول"}</p></div>
 ${row.choices
   .map(
     ({
       slug,
       edition,
     }) => `<div class="choice" data-version="${edition}"><strong>${editions[edition]}</strong>
 <div class="picks">${iconLink("/study/" + slug + "/", "قراءة", "book-open", "primary")}${iconLink("/download/" + slug, "تنزيل", "download")}</div></div>`,
   )
   .join("")}
 </section>`,
   )
   .join("")}</div>`;
}
const tool = (id, title, icon, extra = "", text = "") =>
  `<button type="button" id="${id}" aria-label="${title}" title="${title}" ${extra}>${svg(icon)}${text}</button>`;
const readerPanel = () => `<section id="pdf-frame" aria-label="قارئ المذكرة" data-nosnippet>
 <div class="pdf-tools">
  <div class="pdf-group">
   ${tool("find-toggle","بحث في الملف","search",'aria-expanded="false" aria-controls="find-bar" disabled')}
   ${tool("index-toggle","الفهرس","list",'aria-expanded="false" aria-controls="pdf-index" disabled',"<span>الفهرس</span>")}
  </div>
  <div class="pdf-group pdf-nav">
   ${tool("prev","الصفحة السابقة","arrow-up","disabled")}
   ${tool("next","الصفحة التالية","arrow-down","disabled")}
   <input id="pn" aria-label="رقم الصفحة" type="text" inputmode="numeric" value="١" dir="ltr" disabled><span id="total"></span>
  </div>
  <div class="pdf-group pdf-scale">
   ${tool("minus","تصغير","minus","disabled")}${tool("plus","تكبير","plus","disabled")}
   <select id="fit" aria-label="حجم العرض" disabled><option value="page">ملاءمة الصفحة</option><option value="width">ملاءمة العرض</option><option value="1">١٠٠٪</option><option value="1.25">١٢٥٪</option><option value="1.5">١٥٠٪</option><option value="2">٢٠٠٪</option><option value="custom" hidden>تخصيص</option></select>
  </div>
  ${tool("expand","ملء الشاشة","maximize",'aria-pressed="false"')}
 </div>
 <form id="find-bar" hidden role="search" aria-label="البحث في المذكرة">
  <input id="find-input" aria-label="نص البحث" placeholder="ابحث في المذكرة" maxlength="100" autocomplete="off">
  <button type="submit" aria-label="النتيجة التالية" title="النتيجة التالية">${svg("arrow-down")}</button>${tool("find-prev","النتيجة السابقة","arrow-up")}${tool("find-close","إغلاق البحث","x")}
  <span id="find-result" role="status"></span>
 </form>
 <div class="pdf-stage">
  <aside id="pdf-index" aria-label="فهرس المذكرة" hidden>
   <div class="pdf-head"><strong>الفهرس</strong>${tool("index-close","إغلاق الفهرس","x")}</div>
   <div id="outline"></div><div id="page-list"></div>
  </aside>
  <div id="book-view" tabindex="0" role="region" aria-label="الصفحات المتتابعة"><div id="pdf-pages"></div></div>
 </div>
</section>`;
const reader = (
  v, pair,
) => `${crumbs([common, `<a id="go-back" href="/study/${v.key}/?grade=${v.grade}&amp;track=${v.track}&amp;subject=${v.subject}">${v.label}</a>`])}
 <div class="line"><div><div class="reader-title">${badge(svg(catalogue.find(s=>s.key===v.key).icon))}<h1>${studyTitle(v, subjects[v.subject])}</h1></div><p class="blurb">${gradeName(v.grade)} · ${v.grade >= 11 ? tracks[v.track] : "الفصل الأول"} · ${v.label} · ${editions[v.edition]}</p></div><div class="picks">${iconLink("/download/" + v.slug, "تنزيل", "download", "primary")}<button class="action" data-save-path="/study/${v.slug}/" aria-pressed="false">${svg("bookmark")}<span data-save-label>أضف للمفضلة</span></button></div></div>
 ${pair}
 <p class="blurb" data-study-topics>${introduction(v, ar)}</p>
 ${readerPanel()}
 <p id="reader-info" role="status">جارٍ فتح الملف…</p><div class="line reader-links"><a class="action" id="source" href="/preview/${v.slug}">${svg("external-link")}فتح ملف PDF مباشرة</a><a class="action" id="return" href="/study/${v.key}/">${svg("arrow-left")}الرجوع إلى ${v.label}</a></div>`;
const secure = {
  "Cache-Control": "no-store",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; script-src 'self'; worker-src 'self'; img-src 'self' data:; font-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
import {feedback,reportControl,record,enabled as activityEnabled} from "./activity.mjs";
import {labEventEndpoint,publicLabSettings,reserveAiQuota} from "./lab-events.mjs";
export default {
 async fetch(req,env={},ctx){
  const path=new URL(req.url).pathname;
  if (path.startsWith("/lesson-cover/")) {
    const u = new URL(req.url);
    const video = coverVideo(u);
    if (req.method !== "GET" || !video || u.origin !== "https://kuwaitibooks.com" ||
        !activityEnabled(env) || env.SEO_PUBLIC !== "true")
      return new Response(null, { status: 404 });
    const visible = await env.ACTIVITY_DB.prepare(
      "SELECT 1 FROM lesson_banners WHERE published=1 AND video=? LIMIT 1",
    ).bind(video).first().catch(() => null);
    return visible ? lessonCover(video) : new Response(null, { status: 404 });
  }
  if(path==="/api/v1/lesson-event")return lessonEvent(req,env).catch(()=>new Response(null,{status:503}));
  if(path==="/api/v1/search-visit")return searchEvent(req,env).catch(()=>new Response(null,{status:503,headers:{"Cache-Control":"no-store"}}));
  if(path==="/api/v1/reports")return feedback(req,env).catch(()=>new Response(null,{status:503}));
  if(path==="/api/v1/lab/events")return labEventEndpoint(req,env).catch(()=>new Response(null,{status:503,headers:{"Cache-Control":"no-store"}}));
  if(path==="/api/v1/lab/settings"&&req.method==="GET")return Response.json(await publicLabSettings(env),{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
  if(path==="/api/v1/lab/ai"){
   // No AI provider is connected and no paid call may be made. The quota
   // guard is fail-closed and the local-knowledge fallback is offered.
   if(req.method!=="POST")return new Response(null,{status:405});
   const gate=env.LAB_AI_PROVIDER&&env.ACTIVITY_DB?await reserveAiQuota(env.ACTIVITY_DB,1).catch(()=>({ok:false,reason:"ai_unavailable"})):{ok:false,reason:"ai_unavailable"};
   return Response.json({ok:false,reason:gate.reason||"ai_unavailable",fallback:"local_knowledge"},{status:503,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex"}});
  }
  const demo=isLayoutDemo(req,env,information);
  const source=demo && (path==="/grades"||path.startsWith("/grades/")||path==="/favorites/")
    ?new Request(new URL(path,req.url),req):req;
  const r=await respond(source,env);
  if(!demo&&activityEnabled(env)&&ctx?.waitUntil)ctx.waitUntil(record(req,env,r).catch(()=>{}));
  return maybeAdLayout(req,env,r,demo);
 }
};
async function respond(req,env){
    const u = new URL(req.url),
      p = u.pathname;
    if (
      u.origin !== "https://kuwaitibooks.com" ||
      !["GET", "HEAD"].includes(req.method)
    )
      return initial.fetch(req);
    const qr = await qrResponse(req, env, curriculum);
    if (qr) return qr;
    const seo = await seoResponse(req, env);
    if (seo) return seo;
    if (/^\/(?:books|library|covers)(?:\/|$)/.test(p))
      return new Response(null, {status:302,headers:{...secure,Location:u.origin+"/study/"}});
    if (p === "/favorites/") return libraryResponse(req, {});
    const send = (
      status,
      body,
      type = "text/html; charset=utf-8",
      overrides = {},
    ) =>
      new Response(req.method === "HEAD" ? null : body, {
        status,
        headers: { ...secure, "Content-Type": type, ...overrides },
      });
    if (Object.hasOwn(resources, p)) {
      const [type, data, packed] = resources[p];
      const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      return send(
        200,
        packed
          ? new Blob([bytes])
              .stream()
              .pipeThrough(new DecompressionStream("gzip"))
          : bytes,
        type,
        { "Cache-Control": "public,max-age=3600" },
      );
    }
    if (/^\/(preview|download)\//.test(p))
      return deliver(
        req,
        env,
        p.slice(p.indexOf("/", 1) + 1),
        p.startsWith("/download/"),
      );
    const go = (path) =>
      send(308, null, "text/plain", { Location: u.origin + path });
    const indexable = env.ENVIRONMENT === "production" && env.SEO_PUBLIC === "true" && !u.search && p.startsWith("/study/");
    const indexing = {"X-Robots-Tag": indexable ? "index, follow" : "noindex"};
    const render = (title, main, script = "", structured = []) =>
      send(200, html(p, { title, main, script, index: indexable, structured: indexable ? structured : [] }), "text/html; charset=utf-8", indexing);
    if (p === "/") {
      const eligible = activityEnabled(env) && env.SEO_PUBLIC === "true" && !u.searchParams.has("preview");
      const banners = eligible ? await lessons(env.ACTIVITY_DB).then(lessonBanners).catch(()=>"") : "";
      const index = env.ENVIRONMENT === "production" && env.SEO_PUBLIC === "true";
      return send(200, html(p, {title:"مذكرات وملخصات المنهج الكويتي", description:"مذكرات وملخصات ونماذج اختبارات للمنهج الكويتي حسب الصف والمادة، قراءة وتنزيل PDF.", index, structured: index ? [website] : [], main:home(banners),script:banners?"/lessons.js":""}), "text/html; charset=utf-8", {"X-Robots-Tag":index?"index, follow":"noindex"});
    }
    if (p === "/student-lab") return go("/student-lab/");
    if (p === "/student-lab/") {
      const settings=await publicLabSettings(env);
      if(!settings.lab)return send(503,html(p,{title:"مختبر الطالب",index:false,main:"<p>مختبر الطالب متوقف مؤقتًا.</p>"}),"text/html; charset=utf-8",{"Cache-Control":"no-store","X-Robots-Tag":"noindex"});
      return send(200,html(p,{title:"مختبر الطالب | إعداد التقارير والمشاريع",description:"أنشئ مسودة تقرير أو مشروع أو بحث، وعدّلها على جهازك ثم نزّلها بصيغة PDF أو Word.",index:false,main:lab().replace('id="lab"', "id=\"lab\" data-settings='"+JSON.stringify(settings)+"'"),script:"/student-lab/lab.js?v=adminlab3"}),"text/html; charset=utf-8",{"Cache-Control":"no-store"});
    }
    if (p === "/videos") return go("/videos/");
    if (p.startsWith("/videos/")) {
      const view = videoView(p);
      if(view && activityEnabled(env) && env.SEO_PUBLIC==="true" && !u.searchParams.has("preview") && await env.ACTIVITY_DB.prepare("SELECT 1 FROM lesson_banners WHERE published=1 LIMIT 1").first().catch(()=>null))
        view.main=view.main.replace("لا توجد فيديوهات منشورة حاليًا.",'<a href="/#featured-lessons">شاهد الدروس المنشورة في الرئيسية</a>');
      return view ? render(view.title, view.main) : send(404, html("/404/"));
    }
    if (p === "/grades/") return go("/#grades");

    if (p === "/study") return go("/study/");
    if (p === "/study/")
      return render("أقسام المذاكرة", directory(), "/filters.js", studyTrail());
    if (p.startsWith("/study/")) {
      const part = p.slice(7).replace(/\/$/, ""),
        s = catalogue.find((i) => i.key === part);
      const v = files.get(part);
      if (s || v) {
        if (!p.endsWith("/")) return go(p + "/");
        if (s) return render(s.label + " للفصل الأول في الكويت", sectionPage(s), "/filters.js", studyTrail(s));
        const title = studyTitle(v, subjects[v.subject]);
        return send(200, html(p, { title, description: title + ". " + introduction(v, ar), main: reader(v, await pairLink(v, env)) + await reportControl(env) + '<div class="reader-links picks"><a href="' + subjectPath(v) + '">' + svg("library-big") + 'جميع مذكرات المادة</a><a href="/method/">' + svg("book-open-check") + 'كيف نراجع المذكرات؟</a><a href="/contact/">' + svg("mail") + 'أبلغ عن خطأ</a></div><p class="blurb">© 2026 شركة كويتي بوكس. جميع الحقوق محفوظة. يُمنع الاستخدام التجاري دون إذن كتابي.</p>', script: "/continuous.js", index: indexable, structured: indexable ? studyTrail(v, [title, p]) : [] }), "text/html; charset=utf-8", indexing);
      }
      return send(404, html("/404/"));
    }
    return initial.fetch(req, env);
  }
