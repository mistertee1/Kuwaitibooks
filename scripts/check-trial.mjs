// Read-only check of the full review catalogue. Run manually on staging only.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const origin = "https://kuwaiti-books-staging.eleensd.workers.dev";
const api = "/api/v1/books";
async function get(path, { status = 200, method = "GET", headers = {} } = {}) {
  const r = await fetch(origin + path, {
    method,
    redirect: "error",
    headers,
    signal: AbortSignal.timeout(65000),
  });
  assert.equal(r.status, status);
  assert.equal(r.headers.get("x-robots-tag"), "noindex");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.match(r.headers.get("cache-control") ?? "", /no-store/);
  return r;
}
async function query(q) {
  const data = await (
    await get(api + "?scope=trial&" + new URLSearchParams(q))
  ).json();
  assert.ok(
    !/object_key|cover_key|sha256|etag|search_key|\.r2\.|drive\.google|hold\/|trial\/|indexes\//i.test(
      JSON.stringify(data),
    ),
    "private fields exposed",
  );
  assert.ok(
    data.items.every(
      (x) =>
        x.kind === "trial" &&
        /^kb-[a-z0-9-]+$/.test(x.id) &&
        ["trial", "hold", "manual"].includes(x.review),
    ),
  );
  return data;
}
const rows = [];
for (let page = 1; page <= 5; page++) {
  const d = await query({ page });
  assert.equal(d.more, page !== 5);
  assert.equal(d.page, page);
  rows.push(...d.items);
}
assert.equal(rows.length, 119);
assert.equal(new Set(rows.map((x) => x.id)).size, 119);
assert.equal(rows.filter((x) => x.review === "hold").length, 4);
assert.equal(rows.filter((x) => x.review === "manual").length, 2);
for (const track of ["science", "literary"]) {
  const { items } = await query({ grade: 12, track });
  const ids = (list) => list.map((x) => x.id).sort();
  assert.deepEqual(
    ids(items),
    ids(
      rows.filter((x) => x.grade === 12 && [track, "common"].includes(x.track)),
    ),
  );
}
const find = await query({ q: "الأحياء", grade: 12 });
assert.equal(find.items.length, 1);
assert.equal(find.items[0].subject, "biology");
const link = (row, kind) =>
  api + "/" + row.id + "/" + kind + "?v=" + row.version;
const smallest = rows
  .filter((r) => r.review === "trial")
  .sort((a, b) => a.bytes - b.bytes)[0];
const url = link(smallest, "preview");
await get(url.replace(/\d+$/, "0"), { status: 404 });
await get(url, {
  headers: { Range: "bytes=" + smallest.bytes + "-" },
  status: 416,
});
await get("/api/v1/admin/overview", { status: 403 });
const pdf = await get(link(smallest, "download"));
assert.match(pdf.headers.get("content-disposition"), /^attachment/);
const bytes = Buffer.from(await pdf.arrayBuffer());
assert.equal(bytes.length, smallest.bytes);
assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
assert.match(bytes.subarray(-1024).toString("latin1"), /%%EOF\s*$/);
assert.ok(
  '"' + createHash("md5").update(bytes).digest("hex") + '"' ===
    pdf.headers.get("etag"),
  "download checksum mismatch",
);
console.log(
  "PASS catalogue, tracks, search, admin lock, 404/416, complete PDF and checksum",
);
async function check(row) {
  const preview = await get(link(row, "preview"), {
    headers: { Range: "bytes=0-4" },
    status: 206,
  });
  assert.equal(preview.headers.get("content-range"), "bytes 0-4/" + row.bytes);
  assert.equal(await preview.text(), "%PDF-");
  const cover = await get(link(row, "cover"));
  assert.equal(cover.headers.get("content-type"), "image/webp");
  const img = Buffer.from(await cover.arrayBuffer());
  assert.equal(img.subarray(0, 4).toString(), "RIFF");
  assert.equal(img.subarray(8, 12).toString(), "WEBP");
  assert.equal(img.length, Number(cover.headers.get("content-length")));
  if (row.review !== "trial") {
    const page = await (await get("/books/" + row.id + "/")).text();
    assert.ok(
      page.includes(
        row.review === "hold" ? "تداخل في بعض الإجابات" : "تحتاج تدقيقًا يدويًا",
      ),
    );
  }
}
const pending = rows.slice();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (pending.length) await check(pending.shift());
  }),
);
console.log(
  "PASS 119 PDF ranges, 119 WebP covers, 4 hold and 2 manual notices",
);
