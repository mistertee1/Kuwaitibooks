import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
const read = (p) => readFileSync(p, "utf8");
test("no PDFs, credentials, private URLs or write-capable bucket calls", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean);
  for (const file of files) {
    assert.doesNotMatch(
      file,
      /(^|\/)(\.private|\.dev\.vars|\.env|.*\.(pdf|key|pem))($|\/)/i,
    );
    if (!/\.(mjs|ts|astro|json|md|css|sql|csv|yml|jsonc|js)$/.test(file))
      continue;
    const source = read(file);
    assert.doesNotMatch(
      source,
      /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|gh[pousr]_[a-zA-Z0-9]{32,}|AIza[0-9A-Za-z_-]{35}|drive\.google\.com\/(?:file|drive)\//,
    );
    if (file.startsWith("worker/"))
      assert.doesNotMatch(
        source,
        /BOOKS\.(put|delete|createMultipartUpload|resumeMultipartUpload)\b/,
      );
    if (/^(worker|src)\//.test(file))
      assert.doesNotMatch(source, /\.innerHTML\s*=|eval\(|type=["']file["']/);
  }
});
test("catalogue constraints reject invalid combinations", () => {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync("migrations")
    .filter((s) => s.endsWith(".sql"))
    .sort())
    db.exec(read("migrations/" + file));
  assert.equal(db.prepare("SELECT count(*) AS n FROM grades").get().n, 12);
  db.exec(
    "INSERT INTO years VALUES('2026-2027');INSERT INTO subjects VALUES('math','الرياضيات');",
  );
  assert.throws(() =>
    db.exec(
      "INSERT INTO curriculum VALUES(1,'2026-2027',5,1,'literary','math')",
    ),
  );
  assert.throws(() =>
    db.exec(
      "INSERT INTO curriculum VALUES(1,'2026-2027',12,3,'science','math')",
    ),
  );
  assert.throws(() =>
    db.exec(
      "INSERT INTO sources VALUES(1,'invalid','http://example.invalid/',NULL)",
    ),
  );
  db.close();
});
test("confirmed issues cannot be re-imported as clean under another key", () => {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync("migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort())
    db.exec(read("migrations/" + file));
  const entries = db.prepare("SELECT * FROM content_holds").all();
  assert.equal(entries.length, 4);
  for (const { sha256 } of entries) {
    assert.throws(
      () =>
        db
          .prepare(
            "INSERT INTO inventory(object_key,etag,bytes,state,sha256) VALUES('published/test.pdf','fixture',1,'clean',?)",
          )
          .run(sha256),
      /content review required/,
    );
  }
  db.exec(
    "INSERT INTO inventory(object_key,etag,bytes) VALUES('incoming/review.pdf','fixture',1)",
  );
  assert.throws(
    () =>
      db
        .prepare("UPDATE inventory SET state='clean',sha256=?")
        .run(entries[0].sha256),
    /content review required/,
  );
  db.close();
});
test("verified inventory and explicit review holds match the queue", () => {
  const rows = read("docs/inventory.csv")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","));
  const layout = read("docs/layout-review.csv")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","));
  assert.equal(rows.length, 119);
  assert.equal(rows.length, layout.length);
  assert.equal(new Set(rows.map((r) => r[8])).size, rows.length);
  assert.equal(
    rows.reduce((n, r) => n + Number(r[6]), 0),
    2798216557,
  );
  assert.equal(
    rows.reduce((n, r) => n + Number(r[7]), 0),
    18877,
  );
  assert.equal(
    layout.reduce((n, r) => n + Number(r[2]), 0),
    922,
  );
  for (const [i, r] of rows.entries()) {
    assert.equal(r[1], layout[i][0]);
    assert.match(r[8], /^[0-9a-f]{64}$/);
    assert.equal(r[12], "unverified");
    assert.equal(r[13], layout[i][4] ? "hold" : "pending");
    if (r[13] === "hold")
      assert.ok(read("migrations/0002_content_holds.sql").includes(r[8]));
  }
});
