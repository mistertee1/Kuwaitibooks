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
