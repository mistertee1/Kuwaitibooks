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
