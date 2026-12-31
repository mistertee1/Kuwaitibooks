// Ordinary pages carry inert layout anchors. No provider, request or identifier.
const browse = (p) =>
  p === "/" ||
  p === "/study/" ||
  /^\/study\/[a-z-]+\/$/.test(p) ||
  p === "/grades" ||
  p.startsWith("/grades/");
const anchor = (kind) => '<template data-kb-slot="' + kind + '"></template>';

export function reserveSlots(path, content) {
  if (!browse(path)) return content + anchor("bottom");
  let main = content;
  if (path === "/")
    main = main.replace("</section>", "</section>" + anchor("top"));
  else {
    // Keep banners outside flex headings, controls and the grid itself.
    const point = path.startsWith("/study/")
      ? '<div class="controls" id="filters">'
      : main.includes('class="grade-switch"')
        ? '<nav class="grade-switch"'
        : '<div class="group-list resource-grid">';
    const at = main.indexOf(point);
    if (at >= 0) main = main.slice(0, at) + anchor("top") + main.slice(at);
  }
  const cards =
    path.startsWith("/grades") &&
    !main.includes('class="group-list resource-grid"')
      ? /<a class="subject-tile" [^>]*>[\s\S]*?<\/a>/g
      : /<section class="course(?: [^"]*)?"[^>]*>[\s\S]*?<\/section>/g;
  let count = 0,
    after = 0;
  for (const match of main.matchAll(cards)) {
    if (++count === 8) after = match.index + match[0].length;
    if (count === 9) {
      main = main.slice(0, after) + anchor("grid") + main.slice(after);
      break;
    }
  }
  const side = path !== "/" && path !== "/study/" && path !== "/grades";
  return main + (side ? anchor("side") : "") + anchor("bottom");
}

export const slot = (kind, label, sizes) =>
  '<aside class="kb-ad-slot kb-ad-' +
  kind +
  '" data-ad-placement="' +
  kind +
  '" aria-label="معاينة مساحة إعلانية"><strong>مساحة إعلانية · معاينة</strong><span>' +
  label +
  '</span><small dir="ltr">' +
  sizes +
  "</small></aside>";

export const popup =
  '<div class="kb-ad-demo"><button type="button" id="kb-ad-demo-open">معاينة الإعلان المنبثق</button>' +
  '<dialog id="kb-ad-dialog" aria-labelledby="kb-ad-dialog-title"><form method="dialog"><button type="submit" aria-label="إغلاق المعاينة">×</button><h2 id="kb-ad-dialog-title">معاينة إعلان Vignette</h2><p>إعلان تجريبي فقط · لا يُحمّل أي إعلان خارجي.</p><div class="kb-ad-modal-space">مساحة الإعلان</div><button class="kb-ad-close" type="submit">إغلاق ومتابعة التصفح</button></form></dialog></div>';

export function layoutPreview(path, markup) {
  if (!markup.includes(anchor("bottom"))) return markup;
  const frame = '<main id="main" class="wrap">';
  const note =
    '<div class="kb-ad-preview-note">معاينة مواضع الإعلانات فقط · لا تظهر هذه المساحات للطلاب</div>';
  let page = markup
    .replace(frame, frame + note)
    .replace(
      anchor("bottom"),
      slot("bottom", "بعد المحتوى وقبل تذييل الصفحة", "728×90 / 320×100"),
    );
  if (!browse(path)) return page;
  page = page
    .replace(anchor("top"), slot("top", "بعد مقدمة الصفحة", "728×90 / 320×100"))
    .replace(anchor("grid"), slot("grid", "بين البطاقات", "300×250"));
  if (page.includes(anchor("side"))) {
    page = page
      .replace(
        note,
        note +
          '<div class="kb-ad-layout kb-ad-has-side"><div class="kb-ad-content">',
      )
      .replace(
        anchor("side"),
        "</div>" + slot("side", "جانب المحتوى · كمبيوتر", "300×600") + "</div>",
      );
  }
  return page.replace(
    "</main>",
    popup + '<script defer src="/ad-layout-preview.js"></script></main>',
  );
}

export function isLayoutDemo(req, env, information) {
  const u = new URL(req.url);
  return (
    env.ENVIRONMENT === "production" &&
    u.origin === "https://kuwaitibooks.com" &&
    ["GET", "HEAD"].includes(req.method) &&
    u.search === "?preview=layout" &&
    (browse(u.pathname) ||
      u.pathname === "/favorites/" ||
      u.pathname.startsWith("/videos/") ||
      /^\/study\/[a-z-]+\/\d{1,2}\/[a-z-]+\/[a-z-]+\/[a-z0-9-]+\/$/.test(
        u.pathname,
      ) ||
      information.includes(u.pathname))
  );
}

export async function maybeAdLayout(req, env, response, demo) {
  const path = new URL(req.url).pathname;
  const preview =
    demo ||
    (["local", "staging"].includes(env.ENVIRONMENT) &&
      env.ADS_LAYOUT_PREVIEW === "true" &&
      env.SEO_PUBLIC !== "true" &&
      browse(path));
  if (
    !preview ||
    !["GET", "HEAD"].includes(req.method) ||
    response.status !== 200 ||
    !response.headers.get("content-type")?.startsWith("text/html")
  )
    return response;
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Robots-Tag", "noindex, nofollow");
  if (req.method === "HEAD") return new Response(null, { headers });
  const original = (await response.text()).replace(
    /<meta name="robots" content="[^"]*">/,
    '<meta name="robots" content="noindex, nofollow">',
  );
  return new Response(layoutPreview(path, original), { headers });
}
