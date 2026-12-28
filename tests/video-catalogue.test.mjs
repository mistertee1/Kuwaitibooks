import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
const rows = JSON.parse(
  readFileSync(new URL("../src/lib/video-catalogue.json", import.meta.url)),
);
test("video plan preserves all reported grade and subject totals", () => {
  const totals = (key) => rows.reduce((sum, row) => sum + row[key], 0);
  assert.equal(rows.length, 120);
  assert.equal(totals("total"), 1875);
  assert.equal(totals("ideas"), 4159);
  assert.equal(totals("questions"), 9218);
  assert.equal(totals("review"), 19);
  assert.equal(new Set(rows.map((r) => r.grade + "/" + r.id)).size, 120);
  assert.deepEqual(
    Array.from({ length: 12 }, (_, i) =>
      rows
        .filter((r) => r.grade === i + 1)
        .reduce((sum, r) => sum + r.total, 0),
    ),
    [131, 122, 121, 135, 135, 175, 136, 148, 142, 167, 243, 220],
  );
  for (const row of rows) {
    assert.equal(row.semester, 1);
    assert.equal(row.lessons + row.review, row.total);
    assert.ok(row.chapters > 0 && row.lessons > 0);
    assert.ok(!("url" in row));
    if (row.chapterLessons) {
      assert.equal(row.chapterLessons.length, row.chapters);
      assert.equal(
        row.chapterLessons.reduce((a, b) => a + b, 0),
        row.lessons,
      );
    }
  }
});
