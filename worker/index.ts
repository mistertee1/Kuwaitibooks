import { trialTable, trialCover, type Trial, enabled } from "./trial.ts";
import { admin, authorize } from "./admin.ts";
import {
  current,
  exposed,
  visible,
  catalogue,
  fail,
  input,
  json,
  metric,
  type Env,
} from "./common.ts";
import { file } from "./storage.ts";
import { studyFile } from "./study-files.ts";
import { metadata } from "./metadata.ts";

async function handle(req: Request, env: Env, ctx: ExecutionContext) {
  const u = new URL(req.url),
    path = u.pathname,
    p = u.searchParams,
    db = env.DB;
  const { table, args } = visible(env);
  const read = req.method === "GET" || req.method === "HEAD";
  const asset = (path: string) => env.ASSETS.fetch(new URL(path, u.origin));
  if (
    path.includes("%") ||
    path.includes("//") ||
    path.startsWith("/detail") ||
    path.startsWith("/console")
  )
    fail(404);
  const subjectPath =
    /^\/grade-([1-9]|1[012])\/(?:(literary|science)\/)?semester-([12])\/([a-z0-9-]+)\/$/.exec(
      path,
    );
  if (subjectPath && read) {
    const [, grade, track, semester, subject] = subjectPath;
    const query = new URLSearchParams({ grade, semester, subject });
    if (track) query.set("track", track);
    if (enabled(env)) query.set("scope", "trial");
    const found = await catalogue(env, query);
    if (found.items.length === 1)
      return Response.redirect(
        new URL("/books/" + found.items[0].id + "/", u).href,
        302,
      );
    if (found.items.length > 1)
      return Response.redirect(new URL("/library/?" + query, u).href, 302);
  }
  if (path.startsWith("/admin") || path.startsWith("/api/v1/admin/")) {
    const consolePage = path === "/admin" || path === "/admin/";
    if (path.startsWith("/admin") && !consolePage) fail(404);
    const action = consolePage ? "overview" : path.slice(14);
    const identity = await authorize(req, env, action);
    if (consolePage) {
      if (!read) fail(405);
      if (path === "/admin")
        return Response.redirect(new URL("/admin/", u).href, 308);
      return asset("/console/");
    }
    return admin(req, env, action, identity);
  }
  const record = (name: string, v = 0) =>
    ctx.waitUntil(metric(db, name, v).catch(() => {}));
  if (path.startsWith("/api/")) {
    if (path.startsWith("/api/v1/study/")) return studyFile(req, env);
    if (!read) {
      if (req.method !== "POST") fail(405);
      if (env.ENVIRONMENT !== "local" && !env.REPORT_LIMIT) fail(503);
      if (
        env.REPORT_LIMIT &&
        !(
          await env.REPORT_LIMIT.limit({
            key: req.headers.get("CF-Connecting-IP") || "unknown",
          })
        ).success
      )
        fail(429);
      const data = await input(req);
      if (typeof data.id !== "string" || data.id.length > 120) fail();
      const b = await current(env, data.id);
      if (!b || data.version !== b.version) fail(404);
      if (path === "/api/v1/reports") {
        if (
          (await db
            .prepare("SELECT value FROM settings WHERE key='reports'")
            .first("value")) === "false"
        )
          fail(503);
        if (
          typeof data.page !== "number" ||
          !Number.isInteger(data.page) ||
          data.page < 1 ||
          data.page > b.pages ||
          typeof data.reason !== "string" ||
          !["answer", "page", "edition", "rights", "other"].includes(
            data.reason,
          )
        )
          fail();
        if (b.kind === "trial") {
          await db
            .prepare(
              "CREATE TABLE IF NOT EXISTS trial_reports(version INTEGER NOT NULL,page INTEGER NOT NULL,reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP)",
            )
            .run();
        }
        await db
          .prepare(
            "INSERT INTO " +
              (b.kind === "trial" ? "trial_reports" : "reports") +
              "(version,page,reason) VALUES(?,?,?)",
          )
          .bind(b.version, data.page, data.reason)
          .run();
        return json({ ok: true }, 201);
      }
      if (path === "/api/v1/intents") {
        if (
          typeof data.intent !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            data.intent,
          )
        )
          fail();
        if (b.kind === "trial") return json({ ok: true });
        await db.batch([
          db.prepare(
            "DELETE FROM intents WHERE created<datetime('now','-1 day')",
          ),
          db
            .prepare(
              "INSERT INTO intents(id,version) VALUES(?,?) ON CONFLICT DO NOTHING",
            )
            .bind(data.intent, b.version),
        ]);
        return json({ ok: true });
      }
      if (
        path === "/api/v1/events" &&
        (data.event === "preview_started" || data.event === "preview_error")
      ) {
        record(data.event, b.version);
        return json({ ok: true });
      }
      fail(404);
    }
    if (["/api/v1/books", "/api/v1/search"].includes(path)) {
      const result = await catalogue(env, p);
      if (
        req.method === "GET" &&
        p.get("q") &&
        !result.items.length &&
        result.page === 1
      )
        record("search_zero_results");
      return json(result);
    }
    if (path === "/api/v1/grades")
      return json(
        (await db.prepare("SELECT * FROM grades ORDER BY id").all()).results,
      );
    if (path === "/api/v1/subjects") {
      const { table, args } =
        enabled(env) && p.get("scope") === "trial"
          ? await trialTable(env)
          : visible(env);
      return json(
        (
          await db
            .prepare(
              "SELECT DISTINCT subject,subject_name FROM " +
                table +
                " ORDER BY subject",
            )
            .bind(...args)
            .all()
        ).results,
      );
    }
    const match =
      /^\/api\/v1\/books\/([a-z0-9-]{3,120})(?:\/(preview|download|cover))?$/.exec(
        path,
      );
    if (match) {
      const b = await current(env, match[1]);
      if (!b || (p.has("v") && String(b.version) !== p.get("v"))) fail(404);
      if (match[2] === "cover")
        return trialCover(env, b as Trial, req.method === "HEAD");
      if (match[2]) return file(req, env, b, match[2] === "download");
      return json(exposed(b));
    }
    fail(404);
  }
  if (!read) fail(405);
  const publicSite =
    env.ENVIRONMENT === "production" &&
    env.PUBLIC_ORIGIN === u.origin &&
    u.protocol === "https:";
  if (path === "/robots.txt")
    return new Response(
      publicSite
        ? "User-agent: *\nDisallow: /admin/\nDisallow: /api/\nSitemap: " +
            u.origin +
            "/sitemap.xml"
        : "User-agent: *\nDisallow: /",
    );
  if (path === "/sitemap.xml") {
    const { results } = publicSite
      ? await db
          .prepare("SELECT id FROM " + table + " ORDER BY id LIMIT 5000")
          .all<{ id: string }>()
      : { results: [] };
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        (results.length
          ? ["/", ...results.map((x) => "/books/" + x.id + "/")]
              .map((x) => "<url><loc>" + u.origin + x + "</loc></url>")
              .join("")
          : "") +
        "</urlset>",
      { headers: { "Content-Type": "application/xml" } },
    );
  }
  const detail = /^\/books\/([a-z0-9-]{3,120})\/$/.exec(path);
  if (detail) {
    const b = await current(env, detail[1]);
    if (b) {
      if (req.method === "GET") record("book_open", b.version);
      const view = new HTMLRewriter()
        .on("title", {
          element(e) {
            e.setInnerContent(b.title + " | كويتي بوكس");
          },
        })
        .on(".cover", {
          element(e) {
            if (b.kind === "trial") {
              e.setAttribute("class", "cover printed");
              e.setInnerContent(
                '<img alt="غلاف الكتاب" src="/api/v1/books/' +
                  b.id +
                  "/cover?v=" +
                  b.version +
                  '" width="506" height="716">',
                { html: true },
              );
            }
          },
        })
        .on("#book", {
          element(e) {
            e.setAttribute("data-id", b.id);
            e.setAttribute("data-version", String(b.version));
            e.setAttribute("data-pages", String(b.pages));
          },
        })
        .on("[data-file]", {
          element(e) {
            e.setAttribute(
              "href",
              "/api/v1/books/" + b.id + "/download?v=" + b.version,
            );
          },
        })
        .on("#source", {
          element(e) {
            e.setAttribute("href", b.source);
            e.setInnerContent(b.source_name);
          },
        })
        .on('meta[name="description"]', {
          element(e) {
            e.setAttribute(
              "content",
              b.title +
                " للصف " +
                b.grade +
                "، الفصل " +
                b.semester +
                "، طبعة " +
                b.edition,
            );
          },
        })
        .on("head", {
          element(e) {
            if (publicSite && !u.search)
              e.append(metadata(u.origin, b), { html: true });
          },
        });
      const fields = {
        title: b.title,
        grade:
          "الصف " +
          b.grade +
          " · الفصل " +
          (b.semester === 1 ? "الأول" : "الثاني") +
          " · " +
          ({ common: "مشترك", science: "علمي", literary: "أدبي" }[b.track] ||
            ""),
        edition: b.edition + " · \u2066" + b.year + "\u2069",
        bytes:
          b.bytes < 100000
            ? Math.ceil(b.bytes / 1000) + " KB"
            : (b.bytes / 1e6).toFixed(2) + " MB",
        pages: b.pages + " صفحة",
        level:
          b.kind === "trial"
            ? (b as Trial).review === "hold"
              ? "للتجربة فقط · تداخل في بعض الإجابات"
              : (b as Trial).review === "manual"
                ? "للتجربة فقط · تحتاج تدقيقًا يدويًا"
                : "نسخة تجريبية قيد المراجعة"
            : b.kind === "demo"
              ? "عينة تجريبية غير معتمدة"
              : b.level === 1
                ? "صادر عن الجهة الرسمية"
                : "حل خضع لمراجعتين",
      };
      for (const [k, v] of Object.entries(fields))
        view.on('[data-value="' + k + '"]', {
          element(e) {
            e.setInnerContent(v);
          },
        });
      return view.transform(await asset("/detail/"));
    }
  }
  if (path === "/" && req.method === "GET") record("page_view");
  if (path.startsWith("/books/") && !detail) fail(404);
  const response = await env.ASSETS.fetch(req);
  if (
    path === "/contact/" &&
    response.ok &&
    response.headers.get("content-type")?.includes("text/html")
  ) {
    const name = env.PUBLIC_OPERATOR?.trim(),
      email = env.PUBLIC_CONTACT?.trim();
    if (
      name &&
      name.length <= 90 &&
      !/[<>\r\n]/.test(name) &&
      email &&
      email.length <= 200 &&
      /^[a-zA-Z0-9_+.-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,24}$/.test(
        email,
      )
    ) {
      return new HTMLRewriter()
        .on("#direct-contact", {
          element(e) {
            e.setInnerContent(
              "الجهة المشغّلة " +
                name +
                "، للتواصل بشأن الحقوق أو الخصوصية اكتب إلى ",
            );
            e.append(
              '<a dir="ltr" rel="noreferrer" href="mailto:' +
                email +
                '">' +
                email +
                "</a>",
              { html: true },
            );
          },
        })
        .transform(response);
    }
  }
  if (
    path === "/" &&
    publicSite &&
    !u.search &&
    response.ok &&
    (await db.prepare("SELECT 1 FROM " + table + " LIMIT 1").first())
  ) {
    const view = new HTMLRewriter()
      .on("head", {
        element(e) {
          e.append(metadata(u.origin), { html: true });
        },
      })
      .transform(response);
    const headers = new Headers(view.headers);
    headers.set("X-KB-Indexable", "home");
    return new Response(view.body, { headers });
  }
  if (response.status !== 404) return response;
  const missing = await asset("/404.html");
  return new Response(missing.body, { status: 404, headers: missing.headers });
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext) {
    const requestId = crypto.randomUUID();
    const start = Date.now(),
      url = new URL(req.url);
    let res: Response;
    try {
      res = await handle(req, env, ctx);
    } catch (error) {
      const status = error instanceof Response ? error.status : 500;
      res = json({ error: { code: "HTTP_" + status, requestId } }, status);
    }
    const h = new Headers(res.headers);
    h.set("X-Request-ID", requestId);
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; connect-src 'self'",
    );
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "no-referrer");
    h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    h.set("X-Frame-Options", "DENY");
    h.set("Cross-Origin-Resource-Policy", "same-origin");
    h.set("Cross-Origin-Opener-Policy", "same-origin");
    h.set("X-Permitted-Cross-Domain-Policies", "none");
    h.set("Cache-Control", "private, no-store");
    const home = url.pathname === "/" && h.get("X-KB-Indexable") === "home";
    h.delete("X-KB-Indexable");
    if (
      env.ENVIRONMENT !== "production" ||
      url.protocol !== "https:" ||
      env.PUBLIC_ORIGIN !== url.origin ||
      url.search ||
      res.status !== 200 ||
      (!home && !/^\/books\/[a-z0-9-]+\/$/.test(url.pathname))
    )
      h.set("X-Robots-Tag", "noindex");
    if (res.status >= 400 || Date.now() - start >= 2000)
      console.warn(
        JSON.stringify({
          requestId,
          status: res.status,
          ms: Date.now() - start,
        }),
      );
    return new Response(req.method === "HEAD" ? null : res.body, {
      status: res.status,
      headers: h,
    });
  },
} satisfies ExportedHandler<Env>;
