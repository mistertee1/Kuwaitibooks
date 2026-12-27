// Separate entry point. Never expose management on the preview hostname.
import app from "./index.ts";
import type { Env } from "./common.ts";
export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext) {
    const path = new URL(req.url).pathname;
    if (
      env.ENVIRONMENT !== "staging" ||
      path.startsWith("/admin") ||
      path.startsWith("/api/v1/admin") ||
      path.startsWith("/console")
    )
      return new Response(null, {
        status: 403,
        headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
      });
    const response = await app.fetch(req, env, ctx);
    if (
      !response.headers.get("content-type")?.includes("text/html") ||
      !response.body
    )
      return response;
    return new HTMLRewriter()
      .on("body", {
        element(e) {
          e.prepend(
            '<div class="staging-note">نسخة للتجربة فقط · الكتب المعروضة عيّنات توضيحية</div>',
            { html: true },
          );
        },
      })
      .on('[data-value="level"]', {
        element(e) {
          e.setInnerContent("عينة تجريبية غير معتمدة");
        },
      })
      .on("title", {
        element(e) {
          e.prepend("تجربة · ");
        },
      })
      .transform(response);
  },
} satisfies ExportedHandler<Env>;
