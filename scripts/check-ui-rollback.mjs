import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { readFileSync } from "node:fs";
import { schema } from "../tests/local.mjs";
import { restoreSamples, digest } from "../tests/stage-fixture.mjs";
import samples from "../worker/samples.json" with { type: "json" };
import assert from "node:assert/strict";
// Compare the two local UI distributions against one disposable worker and one set of fixtures.
const origin = "http://127.0.0.1:8818";
const { outputFiles } = await build({
  entryPoints: ["worker/staging.ts"],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  write: false,
});
const start = performance.now();
const config = (directory) =>
  convertV4MiniflareOptions({
    port: 0,
    host: "127.0.0.1",
    workers: [
      {
        name: "kb",
        modules: true,
        script: outputFiles[0].text,
        compatibilityDate: "2026-12-01",
        d1Databases: ["DB"],
        r2Buckets: ["BOOKS"],
        bindings: { ENVIRONMENT: "staging" },
        assets: {
          directory,
          binding: "ASSETS",
          run_worker_first: true,
          routerConfig: { has_user_worker: true },
        },
      },
    ],
  });
const mf = new Miniflare(config("dist"));
async function inspect(modern, count) {
  const get = (p, headers = {}) => mf.dispatchFetch(origin + p, { headers });
  const home = await get("/");
  assert.equal(home.status, 200);
  assert.equal(home.headers.get("x-robots-tag"), "noindex");
  const html = await home.text();
  assert.equal(html.includes("stage-art"), modern);
  if (modern) assert.equal((await get("/art/primary.webp")).status, 200);
  assert.ok(html.includes("staging-note"));
  for (const path of [
    "/brand/mark.svg",
    "/brand/horizontal.svg",
    "/brand/horizontal-reverse.svg",
    "/brand/micro.svg",
  ]) {
    const file = await get(path);
    assert.equal(
      digest(new Uint8Array(await file.arrayBuffer())),
      digest(readFileSync("public" + path)),
    );
  }
  assert.equal((await get("/admin/")).status, 403);
  const data = await (await get("/api/v1/books")).json();
  assert.equal(data.items.length, count);
  if (count === 3)
    assert.equal(
      (await get("/api/v1/books/" + samples[0].id + "/download")).status,
      404,
    );
  const path = "/api/v1/books/" + samples[2].id + "/preview";
  assert.equal((await get(path, { Range: "bytes=0-4" })).status, 206);
  assert.equal((await get(path, { Range: "bytes=99999999-" })).status, 416);
  assert.equal(
    digest(new Uint8Array(await (await get(path)).arrayBuffer())),
    samples[2].sha256,
  );
  console.log(
    "PASS",
    modern ? "new" : "previous",
    count,
    "samples",
    Math.round(performance.now() - start),
    "ms",
  );
}
try {
  await mf.ready;
  const db = await mf.getD1Database("DB"),
    bucket = await mf.getR2Bucket("BOOKS");
  const statements = schema
    .replace("CHECK(url LIKE", "CHECK(url='/about/' OR url LIKE")
    .replace(/\n/g, " ")
    .split(/; (?=CREATE|INSERT|DROP)/)
    .map((s) => s.trim().replace(/;$/, ""))
    .filter((s) => s && !s.startsWith("PRAGMA"));
  await db.batch(statements.map((s) => db.prepare(s)));
  await restoreSamples({ db, bucket });
  await inspect(true, 4);
  await db.exec("UPDATE versions SET state='withdrawn' WHERE id=1");
  await inspect(true, 3);
  await mf.setOptions(config(".private/previous-ui/dist"));
  await inspect(false, 3);
  await mf.setOptions(config("dist"));
  await inspect(true, 3);
} finally {
  await mf.dispose();
}
