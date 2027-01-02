import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { managementBuild } from "../scripts/build-management.mjs";
import { studyBuild } from "../scripts/build-study.mjs";
import { youtubeId } from "../release/lesson-store.mjs";
import { local } from "./local.mjs";
const video = "Abc_1234-56",
  link = "https://youtu.be/" + video + "?si=discardme";
test("Lesson links are video-only and exclude external hosts, tracking parameters and credentials", () => {
  for (const s of [
    link,
    "https://www.youtube.com/shorts/" + video,
    "https://m.youtube.com/watch?v=" + video + "&list=a",
    "https://youtube.com/live/" + video,
  ])
    assert.equal(youtubeId(s), video);
  for (const s of [
    null,
    "https://www.youtube.com/watch?v=" + video + "&v=" + video,
    "https://youtube.com.fake.invalid/watch?v=" + video,
    "https://fake.invalid@youtu.be/" + video,
    "https://youtu.be/" + video + "/x",
    "https://youtube.com/redirect?url=a",
    "javascript:alert(1)",
    "http://youtu.be/" + video,
  ])
    assert.equal(youtubeId(s), null);
});
test("Only the owner can prepare, publish or hide banners. Impressions and clicks belong to each published video", async (t) => {
  const { mf, db, token, origin } = await local({
    consoleScript: await managementBuild(),
    seed: false,
    activityTest: true,
  });
  t.after(() => mf.dispose());
  const store = await mf.getD1Database("ACTIVITY_DB");
  for (const file of ["activity-schema", "lesson-banners", "lesson-banners"])
    for (const sql of readFileSync("deploy/" + file + ".sql", "utf8")
      .split(";")
      .filter((s) => s.trim()))
      await store.prepare(sql).run();
  await db.exec(
    "INSERT INTO admins(subject,role) VALUES('owner','owner'),('other','analyst')",
  );
  const access = await token("owner"),
    student = "https://kuwaitibooks.com";
  const manage = (value, who = access, source = origin) =>
    mf.dispatchFetch(origin + "/api/v1/admin/lessons", {
      method: value ? "POST" : "GET",
      headers: {
        "Cf-Access-Jwt-Assertion": who,
        "Content-Type": "application/json",
        Origin: source,
      },
      body: value ? JSON.stringify(value) : undefined,
    });
  const list = async () => await (await manage()).json();
  const draft = {
    id: 0,
    revision: 0,
    title: "علم <الخلية>",
    label: "أحياء",
    link: "",
    published: false,
  };
  for (const auth of ["", await token("other")]) {
    assert.equal((await manage(null, auth)).status, 403);
    assert.equal(
      (
        await mf.dispatchFetch(origin + "/lesson-cover/" + video + ".jpg", {
          headers: { "Cf-Access-Jwt-Assertion": auth },
        })
      ).status,
      403,
    );
    assert.equal((await manage(draft, auth)).status, 403);
  }
  assert.equal((await manage(draft, access, student)).status, 403);
  assert.equal((await manage({ ...draft, published: true })).status, 400);
  assert.equal(
    (await manage({ ...draft, link: "https://example.com" })).status,
    400,
  );
  assert.equal((await manage(draft)).status, 200);
  const first = (await list())[0];
  assert.equal(first.published, false);
  const worker = (
    await import(
      "data:text/javascript;base64," +
        Buffer.from(await studyBuild()).toString("base64")
    )
  ).default;
  const env = {
    ENVIRONMENT: "production",
    SEO_PUBLIC: "true",
    ACTIVITY_ENABLED: "true",
    ACTIVITY_DB: store,
    REPORT_LIMIT: { limit: async () => ({ success: true }) },
  };
  const home = async (path = "/", e = env) =>
    await (await worker.fetch(new Request(student + path), e)).text();
  const event = (body, headers = {}, e = env) =>
    worker.fetch(
      new Request(student + "/api/v1/lesson-event", {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          "Sec-Fetch-Site": "same-origin",
          "Content-Length": String(body.length),
          Origin: student,
          ...headers,
        },
        body,
      }),
      e,
    );
  assert.doesNotMatch(await home(), /lesson-card|الخلية|lessons.js/);
  assert.equal((await event("v:" + video)).status, 404);
  const cover = () =>
    worker.fetch(new Request(student + "/lesson-cover/" + video + ".jpg"), env);
  assert.equal((await cover()).status, 404);
  const live = { ...first, link, published: true };
  assert.equal((await manage(live)).status, 200);
  assert.equal((await manage(live)).status, 409);
  assert.equal((await manage({ ...draft, link })).status, 409);
  const page = await home();
  assert.match(page, /lessons\.js\?v=cover1/);
  assert.match(page, /lessons\.css\?v=cover1/);
  assert.match(page, /علم &lt;الخلية&gt;/);
  assert.match(page, /youtube.com\/watch\?v=Abc_1234-56/);
  assert.doesNotMatch(page, /discardme|adsbygoogle/);
  assert.ok(
    page.indexOf("grades-heading") < page.indexOf("lesson-card") &&
      page.indexOf("lesson-card") < page.indexOf("study-heading"),
  );
  for (const p of [
    "/?preview=layout",
    "/study/",
    "/study/memo/12/common/arabic/solved/",
    "/admin/",
  ])
    assert.doesNotMatch(await home(p), /lesson-card|lessons.js|Abc_1234-56/);
  for (const setup of [
    { ENVIRONMENT: "staging" },
    { ACTIVITY_DB: null },
    { SEO_PUBLIC: "false" },
  ])
    assert.doesNotMatch(await home("/", { ...env, ...setup }), /lesson-card/);
  for (const h of [
    { Origin: "https://example.com" },
    { "Sec-Fetch-Site": "cross-site" },
    { "User-Agent": "Googlebot" },
    { DNT: "1" },
    { "Sec-GPC": "1" },
  ])
    assert.equal((await event("v:" + video, h)).status, 403);
  assert.equal((await event("z:" + video)).status, 400);
  assert.equal(
    (
      await event(
        "v:" + video,
        {},
        { ...env, REPORT_LIMIT: { limit: async () => ({ success: false }) } },
      )
    ).status,
    429,
  );
  assert.deepEqual(await (await event("v:" + video)).json(), {
    impressions: 1,
    clicks: 0,
  });
  assert.deepEqual(await (await event("c:" + video)).json(), {
    impressions: 1,
    clicks: 1,
  });
  const another = {
    ...draft,
    link: "https://www.youtube.com/watch?v=other_99999",
    published: true,
  };
  assert.equal((await manage(another)).status, 200);
  assert.equal((await list())[0].clicks, 0);
  assert.match(await home(), /lesson-arrows/);
  const hide = { ...(await list())[1], published: false };
  assert.equal(
    (await manage({ ...hide, link: "https://youtu.be/other_88888" })).status,
    409,
  );
  assert.equal((await manage(hide)).status, 200);
  assert.doesNotMatch(await home(), /Abc_1234-56/);
  assert.equal((await event("c:" + video)).status, 404);
  assert.equal(
    (await manage({ ...(await list())[1], published: true })).status,
    200,
  );
  assert.equal((await list())[1].impressions, 1);
  assert.equal((await list())[1].clicks, 1);
});

test("Only canonical video ids resolve to covers, with a widescreen fallback", async () => {
  const { coverVideo, lessonCover } =
    await import("../release/lesson-cover.mjs");
  const path = "/lesson-cover/" + video + ".jpg";
  const origin = "https://kuwaitibooks.com";
  assert.equal(coverVideo(new URL(origin + path)), video);
  for (const v of [path + "?url=x", path + ".html", "/lesson-cover/bad.jpg"])
    assert.equal(coverVideo(new URL(origin + v)), null);
  const seen = [];
  const img = await lessonCover(video, async (url, opts) => {
    seen.push(url);
    assert.equal(opts.redirect, "error");
    assert.equal(opts.headers, undefined);
    if (seen.length === 1) return new Response(null, { status: 404 });
    return new Response(new Uint8Array([255, 216, 255, 217]), {
      headers: { "Content-Type": "image/jpeg" },
    });
  });
  assert.equal(img.status, 200);
  assert.deepEqual(
    seen,
    ["maxresdefault", "mqdefault"].map(
      (k) => "https://i.ytimg.com/vi/" + video + "/" + k + ".jpg",
    ),
  );
  assert.equal(
    (await lessonCover(video, async () => new Response("bad"))).status,
    404,
  );
  assert.equal(
    (
      await lessonCover(video, async () => {
        throw Error("offline");
      })
    ).status,
    404,
  );
});
