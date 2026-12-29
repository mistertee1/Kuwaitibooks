// Layout preview only: no Google scripts, ad requests, identifiers or timers.
const browse = (p) =>
  p === "/" ||
  p === "/books/" ||
  p === "/covers/" ||
  p === "/study/" ||
  p === "/grades" ||
  /^\/books\/grade\/(?:[1-9]|1[0-2])\/$/.test(p) ||
  /^\/study\/[a-z-]+\/$/.test(p) ||
  /^\/grades\/(?:[1-9]|1[0-2])(?:\/[a-z-]+){0,2}$/.test(p) ||
  /^\/videos\/(?:\d+\/[a-z0-9-]+\/)?$/.test(p);

export const slot = (kind, label, sizes) =>
  '<aside class="kb-ad-slot kb-ad-' + kind +
  '" data-ad-placement="' + kind +
  '" aria-label="معاينة مساحة إعلانية"><strong>مساحة إعلانية · معاينة</strong><span>' +
  label + '</span><small dir="ltr">' + sizes + '</small></aside>';

export const popup = '<div class="kb-ad-demo"><button type="button" id="kb-ad-demo-open">معاينة الإعلان المنبثق</button>' +
  '<dialog id="kb-ad-dialog" aria-labelledby="kb-ad-dialog-title"><form method="dialog"><button type="submit" aria-label="إغلاق المعاينة">×</button><h2 id="kb-ad-dialog-title">معاينة إعلان Vignette</h2><p>إعلان تجريبي فقط · لا يُحمّل أي إعلان خارجي.</p><div class="kb-ad-modal-space">مساحة الإعلان</div><button class="kb-ad-close" type="submit">إغلاق ومتابعة التصفح</button></form></dialog></div>';

export function layoutPreview(path, markup) {
  if (path.startsWith("/videos/") || /لا تتوفر كتب منشورة|لا توجد كتب منشورة/.test(markup) || !browse(path) || /id="book-view"/.test(markup)) return markup;
  const frame = '<main id="main" class="wrap">';
  if (!markup.includes(frame) || !markup.includes("</main>")) return markup;
  const start = markup.indexOf(frame) + frame.length;
  const end = markup.indexOf("</main>", start);
  let main = markup.slice(start, end);
  const banner = slot("top", "تحت الواجهة أو عنوان القسم", "728×90 / 320×100");
  if (path === "/" && main.includes("</section>")) {
    main = main.replace("</section>", "</section>" + banner);
  } else {
    main = main.replace(/<\/h1>(?:<\/section>|<\/div>)?/, tag=>tag+banner);
  }
  // Insert a single sample between the eighth and ninth catalogue cards.
  const cards = /<section class="course(?: [^"]*)?"[^>]*>[\s\S]*?<\/section>/g;
  const matches = [...main.matchAll(cards)];
  if (matches.length >= 9) {
    const at = matches[7].index + matches[7][0].length;
    main = main.slice(0, at) + slot("grid", "داخل شبكة المواد", "300×250") + main.slice(at);
  }
  const sidebar = path !== "/" && path !== "/study/" && path !== "/grades"
    ? slot("side", "جانب المحتوى · كمبيوتر", "300×600")
    : "";
  return markup.slice(0, start) +
    '<div class="kb-ad-preview-note">معاينة تصميم الإعلانات فقط — لا إعلانات حقيقية</div>' +
    '<div class="kb-ad-layout' + (sidebar ? ' kb-ad-has-side' : '') + '"><div class="kb-ad-content">' +
    main + '</div>' + sidebar + '</div>' +
    slot("bottom", "قبل الفوتر", "728×90 / 320×100") + popup +
    '<script defer src="/ad-layout-preview.js"></script>' + markup.slice(end);
}

export async function maybeAdLayout(req, env, response) {
  const url=new URL(req.url);
  const demo=env.ENVIRONMENT==="production" && url.origin==="https://kuwaitibooks.com" && ["/","/study/","/study/memo/"].includes(url.pathname) && url.search==="?preview=layout";
  if ((!demo && (!["local", "staging"].includes(env.ENVIRONMENT) ||
      env.ADS_LAYOUT_PREVIEW !== "true" || env.SEO_PUBLIC === "true")) ||
      req.method !== "GET" || response.status !== 200 ||
      !response.headers.get("content-type")?.startsWith("text/html") ||
      !browse(new URL(req.url).pathname)) return response;
  const original = (await response.text()).replace(/<meta name="robots" content="[^"]*">/,'<meta name="robots" content="noindex, nofollow">');
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(layoutPreview(new URL(req.url).pathname, original), {status: 200, headers});
}
