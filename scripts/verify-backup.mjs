// Read bytes privately on stdin. Never run SQL read from the snapshot.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";

export function verifyBackup(raw, sha256) {
  assert.ok(raw.length > 0 && raw.length <= 2_000_000);
  assert.ok(
    /^[0-9a-f]{64}$/.test(sha256) &&
      createHash("sha256").update(raw).digest("hex") === sha256,
  );
  const data = JSON.parse(raw.toString("utf8"));
  assert.ok(
    data.format === 1 &&
      data.environment === "staging" &&
      !Object.hasOwn(data.tables, "intents") &&
      !Object.hasOwn(data.tables, "lab_event_dedupe"),
  );
  const reference = new DatabaseSync(":memory:"),
    copy = new DatabaseSync(":memory:");
  try {
    for (const file of readdirSync("migrations")
      .filter((s) => s.endsWith(".sql"))
      .sort()) {
      const source = readFileSync("migrations/" + file, "utf8").replace(
        "CHECK(url LIKE",
        "CHECK(url='/about/' OR url LIKE",
      );
      reference.exec(source);
    }
    if (Object.hasOwn(data.tables, "trial_reports"))
      reference.exec(
        "CREATE TABLE trial_reports(version INTEGER NOT NULL,page INTEGER NOT NULL,reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP)",
      );
    const definitions = reference
      .prepare(
        "SELECT name,type,sql FROM sqlite_schema WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*' ORDER BY rowid",
      )
      .all();
    const known = definitions
      .filter((d) => d.type === "table")
      .map((d) => d.name);
    const included = known.filter(
      (k) => !["intents", "lab_event_dedupe"].includes(k),
    );
    assert.ok(
      included.every((k) => Object.hasOwn(data.tables, k)) &&
        Object.keys(data.tables).length === included.length,
    );
    copy.exec("PRAGMA foreign_keys=ON; BEGIN; PRAGMA defer_foreign_keys=ON");
    for (const d of definitions) if (d.type === "table") copy.exec(d.sql);
    let count = 0;
    for (const table of included) {
      const columns = reference
        .prepare("PRAGMA table_info(" + table + ")")
        .all()
        .map((c) => c.name);
      const insert = copy.prepare(
        "INSERT INTO " +
          table +
          " VALUES (" +
          columns.map(() => "?").join(",") +
          ")",
      );
      const rows = data.tables[table];
      assert.ok(Array.isArray(rows) && rows.length <= 2500);
      for (const row of rows) {
        assert.ok(
          Object.keys(row).length === columns.length &&
            columns.every((c) => Object.hasOwn(row, c)),
        );
        insert.run(...columns.map((c) => row[c]));
        count++;
      }
    }
    for (const d of definitions) if (d.type !== "table") copy.exec(d.sql);
    copy.exec("COMMIT");
    assert.ok(
      copy.prepare("PRAGMA integrity_check").get().integrity_check === "ok",
    );
    assert.ok(copy.prepare("PRAGMA foreign_key_check").all().length === 0);
    assert.ok(copy.prepare("SELECT count(*) n FROM grades").get().n === 12);
    assert.ok(
      copy.prepare("SELECT count(*) n FROM live WHERE kind<>'demo'").get().n ===
        0,
    );
    return { ok: true, tables: included.length, rows: count };
  } finally {
    copy.close();
    reference.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const parts = [];
    let n = 0;
    for await (const part of process.stdin) {
      n += part.length;
      if (n > 2_000_000) throw Error();
      parts.push(part);
    }
    console.log(
      JSON.stringify(
        verifyBackup(Buffer.concat(parts), process.env.SNAPSHOT_SHA256 || ""),
      ),
    );
  } catch {
    console.error("Snapshot verification failed");
    process.exitCode = 1;
  }
}
