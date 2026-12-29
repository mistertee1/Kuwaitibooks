import {
  publicReviewBuild,
  reviewResource,
  reviewMarkup,
} from "./layout-review.ts";
import { healthy } from "./heartbeat.ts";
import { enabled } from "./trial.ts";
import { studyAvailable } from "./study-files.ts";
import samples from "./samples.json" with { type: "json" };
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
        headers: {
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
          "X-Request-ID": crypto.randomUUID(),
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy":
            "default-src 'none'; frame-ancestors 'none'",
          "Referrer-Policy": "no-referrer",
        },
      });
    if (path === "/.well-known/staging-check") {
      const allowed = req.method === "GET" && !new URL(req.url).search;
      return new Response(null, {
        status: !allowed
          ? 404
          : (await healthy(env.DB, Date.now()))
            ? 204
            : 503,
        headers: {
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy":
            "default-src 'none'; frame-ancestors 'none'",
          "Referrer-Policy": "no-referrer",
        },
      });
    }
    // A public layout review must never expose the private trial index.
    if (publicReviewBuild) env = { ...env, REVIEW_INDEX: "", STUDY_INDEX: "" };
    const resource = reviewResource(path, req.method);
    if (resource) return resource;
    const response = await app.fetch(req, env, ctx);
    if (
      !response.headers.get("content-type")?.includes("text/html") ||
      !response.body
    )
      return response;
    const study = path === "/study/" && (await studyAvailable(env));
    const rendered = new HTMLRewriter()
      .on("html", {
        element(e) {
          if (enabled(env)) e.setAttribute("data-trial", "true");
          if (study) e.setAttribute("data-study-files", "true");
        },
      })
      .on("body", {
        element(e) {
          e.prepend(
            enabled(env)
              ? '<div class="staging-note">للتجربة فقط · الكتب والحلول قيد المراجعة</div>'
              : '<div class="staging-note">نسخة للتجربة فقط · الكتب المعروضة عيّنات توضيحية</div>',
            { html: true },
          );
        },
      })
      .on("#book", {
        element(e) {
          const sample = samples.find(
            (row) =>
              row.id === e.getAttribute("data-id") &&
              String(row.version) === e.getAttribute("data-version"),
          );
          if (!sample) return;
          // The Arabic sample text is drawn as outlines in the PDF.
          const lines = [
            [
              sample.subject_name,
              sample.topic,
              "عينة لاختبار قارئ الكتب",
              "انتقل للصفحة التالية لقراءة السؤال",
            ],
            [
              "جرّب بنفسك",
              sample.topic,
              sample.question,
              "تجد الإجابة في الصفحة التالية",
            ],
            ["راجع الإجابة", sample.topic, sample.solution, sample.reason],
          ];
          e.setAttribute(
            "data-transcript",
            encodeURIComponent(
              JSON.stringify(lines.map((parts) => parts.join("\n"))),
            ),
          );
        },
      })
      .on("title", {
        element(e) {
          e.prepend("تجربة · ");
        },
      })
      .transform(response);
    return reviewMarkup(req, rendered);
  },
} satisfies ExportedHandler<Env>;
