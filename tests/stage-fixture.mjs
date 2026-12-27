import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import samples from "../worker/samples.json" with { type: "json" };
export const digest = (data) => createHash("sha256").update(data).digest("hex");
export function sampleBytes(row) {
  return readFileSync(".private/stage/" + row.id + ".pdf");
}
// Only called with fresh, in-process Miniflare databases. No credentials or network.
export async function restoreSamples({ db, bucket }, load = sampleBytes) {
  const copies = await Promise.all(
    samples.map(async (row) => {
      const data = await load(row);
      assert.equal(data.length, row.bytes);
      assert.equal(digest(data), row.sha256);
      return { row, data };
    }),
  );
  const statements = [];
  const add = (query, ...params) =>
    statements.push(db.prepare(query).bind(...params));
  add(
    "INSERT INTO sources VALUES(1,?,'/about/',CURRENT_TIMESTAMP)",
    samples[0].source_name,
  );
  for (const { row: r, data } of copies) {
    const n = r.version;
    const key = `published/${r.year}/sem-1/grade-${r.grade}/${r.track}/${r.subject}/e1/v1.pdf`;
    const obj = await bucket.put(key, data);
    assert.equal(obj.etag, r.etag);
    add("INSERT OR IGNORE INTO years VALUES(?)", r.year);
    add(
      "INSERT OR IGNORE INTO subjects VALUES(?,?)",
      r.subject,
      r.subject_name,
    );
    add(
      "INSERT INTO curriculum VALUES(?,?,?,1,?,?)",
      n,
      r.year,
      r.grade,
      r.track,
      r.subject,
    );
    add(
      "INSERT INTO books VALUES(?,?,'demo',?,?,?,1)",
      r.id,
      n,
      r.edition,
      r.title,
      r.search_key,
    );
    add(
      "INSERT INTO inventory(id,object_key,etag,bytes,pages,state,sha256) VALUES(?,?,?,?,3,'clean',?)",
      n,
      key,
      obj.etag,
      obj.size,
      r.sha256,
    );
    add(
      "INSERT INTO versions VALUES(?,?,?,2,'fixture','fixture','fixture','draft')",
      n,
      r.id,
      n,
    );
    add("UPDATE versions SET state='reviewing' WHERE id=?", n);
    add(
      "INSERT INTO reviews(version,reviewer,evidence) VALUES(?,'fixture-a','simulation'),(?,'fixture-b','simulation')",
      n,
      n,
    );
    add("UPDATE versions SET state='approved' WHERE id=?", n);
    add("UPDATE versions SET state='published' WHERE id=?", n);
  }
  await db.batch(statements);
}
