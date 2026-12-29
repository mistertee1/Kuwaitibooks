import { slot, popup } from "../release/ad-layout.mjs";
declare const REVIEW_STYLE: string;
declare const REVIEW_SCRIPT: string;
const sheet = "/review/layout-50.css",
  script = "/review/placements-50.js";
export function reviewResource(path: string, method: string) {
  if (
    typeof REVIEW_STYLE === "undefined" ||
    !["GET", "HEAD"].includes(method) ||
    ![sheet, script].includes(path)
  )
    return null;
  return new Response(
    method === "HEAD" ? null : path === sheet ? REVIEW_STYLE : REVIEW_SCRIPT,
    {
      headers: {
        "Content-Type":
          (path === sheet ? "text/css" : "text/javascript") + "; charset=utf-8",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
export function reviewMarkup(req: Request, response: Response) {
  if (
    typeof REVIEW_STYLE === "undefined" ||
    req.method !== "GET" ||
    response.status !== 200
  )
    return response;
  const u = new URL(req.url),
    path = u.pathname;
  const preview =
    ["/", "/grades/", "/study/", "/library/"].includes(path) &&
    !u.searchParams.has("saved");
  const out = new HTMLRewriter().on("head", {
    element(e) {
      e.append('<link rel="stylesheet" href="' + sheet + '">', { html: true });
    },
  });
  if (preview) {
    const top =
      path === "/"
        ? ".intro"
        : path === "/study/"
          ? ".study-intro"
          : path === "/library/"
            ? "main > .bar:first-child"
            : "main > .directory > #search";
    const ad = slot("top", "أسفل العنوان", "728×90 / 320×100");
    out.on(top, {
      element(e) {
        e.after(ad, { html: true });
      },
    });
    out.on("main", {
      element(e) {
        e.setAttribute("data-kb-review", path);
        if (path === "/library/" || path === "/grades/")
          e.append(slot("side", "جانب المحتوى", "300×600"), { html: true });
        e.append(
          slot("bottom", "قبل التذييل", "728×90 / 320×100") +
            popup +
            '<script defer src="' +
            script +
            '"></script>',
          { html: true },
        );
      },
    });
  }
  return out.transform(response);
}

export const publicReviewBuild = typeof REVIEW_STYLE !== "undefined";
