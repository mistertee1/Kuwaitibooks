import { test } from "node:test";
import assert from "node:assert/strict";
import { planFor, candidates } from "../scripts/ad-plan.mjs";
import { reserveSlots } from "../release/ad-layout.mjs";
import { files } from "../release/study-model.mjs";
const cards =
  '<div class="group-list resource-grid">' +
  '<section class="course"></section>'.repeat(9) +
  "</div>";
const off = { manual: [], testBottomAnchor: false };
test("Only browse directories can test a bottom anchor, never over a direct download", () => {
  const p = "/grades/12";
  const markup = reserveSlots(p, cards);
  assert.deepEqual(planFor(p, markup), {
    manual: ["top", "grid"],
    testBottomAnchor: true,
  });
  for (const control of [
    '<a download href="/x">',
    '<a href="/download/x">',
    '<a href="/pdf/a.pdf">',
    '<a href="/preview/a">',
  ])
    assert.deepEqual(planFor(p, markup + control), off);
  for (const path of ["/grades/12/common/arabic", "/study/memo/"]) {
    assert.deepEqual(planFor(path, markup + '<a href="/download/x">'), {
      manual: ["top"],
      testBottomAnchor: false,
    });
  }
});
test("Readers and unsupported routes cannot inherit the experiment from shared templates", () => {
  const markup = reserveSlots("/grades", cards);
  const paths = new Set(candidates());
  assert.equal(paths.size, candidates().length);
  for (const slug of files.keys()) {
    const p = "/study/" + slug + "/";
    assert.ok(!paths.has(p));
    assert.deepEqual(planFor(p, markup), off);
  }
  for (const path of [
    "/admin/",
    "/privacy/",
    "/favorites/",
    "/videos/",
    "/study/?preview=layout",
    "/grades/13",
    "/study/unknown/",
    "/pdf/example.pdf",
    "/api/v1/books",
    "/404/",
  ])
    assert.deepEqual(planFor(path, markup), off);
  for (const prefix of [
    '<meta name="robots" content="noindex, nofollow">',
    '<canvas id="sheet">',
    '<aside data-ad-placement="top">',
  ])
    assert.deepEqual(planFor("/grades", prefix + markup), off);
  assert.deepEqual(planFor("/grades", ""), off);
});
