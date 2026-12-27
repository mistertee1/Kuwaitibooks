import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync, backup } from "node:sqlite";
import { tmpdir } from "node:os";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  copyFileSync,
  readFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pdf, schema } from "./local.mjs";

test("restore an independent DB and object, then roll back a failed change", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "kb-restore-"));
  const db = new DatabaseSync(join(dir, "original.sqlite"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  db.exec(schema);
  const data = await pdf(),
    hash = (b) => createHash("sha256").update(b).digest("hex");
  const source = join(dir, "source.pdf"),
    dest = join(dir, "restored.pdf");
  writeFileSync(source, data);
  db.prepare(
    "INSERT INTO inventory(object_key,etag,bytes,sha256) VALUES('incoming/restore.pdf','fixture',?,?)",
  ).run(data.length, hash(data));
  db.exec("INSERT INTO settings VALUES('reports','true')");
  await backup(db, join(dir, "snapshot.sqlite"));
  copyFileSync(source, join(dir, "backup.pdf"));
  db.exec("UPDATE settings SET value='false'");
  db.close();
  copyFileSync(join(dir, "backup.pdf"), dest);
  copyFileSync(join(dir, "snapshot.sqlite"), join(dir, "restored.sqlite"));
  const restored = new DatabaseSync(join(dir, "restored.sqlite"));
  assert.equal(
    restored.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(restored.prepare("PRAGMA foreign_key_check").all().length, 0);
  assert.equal(
    restored.prepare("SELECT sha256 FROM inventory").get().sha256,
    hash(readFileSync(dest)),
  );
  assert.equal(
    restored.prepare("SELECT value FROM settings").get().value,
    "true",
  );
  restored.exec("BEGIN;UPDATE settings SET value='false';ROLLBACK;");
  assert.equal(
    restored.prepare("SELECT value FROM settings").get().value,
    "true",
  );
  assert.equal(
    restored.prepare("SELECT count(*) AS total FROM live").get().total,
    0,
  );
  restored.close();
});

test("evidence migration upgrades a populated copy, blocks incomplete records and retains review history", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const upgrade = readFileSync("migrations/0003_evidence.sql", "utf8").trim();
    assert.ok(schema.includes(upgrade));
    const [prior] = schema.split(upgrade);
    db.exec(prior);
    db.exec(`INSERT INTO years VALUES('2026-2027');
 INSERT INTO subjects VALUES('math','رياضيات');
 INSERT INTO curriculum VALUES(1,'2026-2027',5,1,'common','math');
 INSERT INTO sources VALUES(1,'fixture','https://elibrary.moe.edu.kw/',CURRENT_TIMESTAMP);
 INSERT INTO books VALUES('sample-one',1,'student','v1','test','test',1);
 INSERT INTO inventory(object_key,etag,bytes,pages,state,sha256) VALUES('published/sample.pdf','fake',1,3,'clean',lower(hex(randomblob(32))));
 INSERT INTO versions VALUES(1,'sample-one',1,2,'verified','   ','verified','draft');
 UPDATE versions SET state='reviewing';
 INSERT INTO reviews(version,reviewer,evidence) VALUES(1,'one','test'),(1,'two','test');
 UPDATE versions SET state='approved';
 UPDATE versions SET state='published';`);
    const live = () => db.prepare("SELECT count(*) AS n FROM live").get().n;
    assert.equal(live(), 1);
    db.exec(upgrade);
    assert.equal(live(), 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM reviews").get().n, 2);
    assert.equal(
      db.prepare("SELECT state FROM versions").get().state,
      "published",
    );
    assert.equal(
      db.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    db.close();
  }
});
