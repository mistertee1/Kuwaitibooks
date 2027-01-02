import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { files, ar } from "../release/study-model.mjs";
import { deliver } from "../release/study-delivery.mjs";
import { supplement, introduction } from "../release/study-pages.mjs";
import index from "../release/study-pages.json" with { type: "json" };
test("each approved PDF has its own measured footer and topic evidence", () => {
  assert.equal(Object.keys(index).length, files.size);
  for (const [key, v] of files) {
    const [len, n, prev, ids, count, words] = index[key];
    assert.ok(len > prev && prev > 0 && ids.every((i) => i < n) && count > 1);
    assert.ok(
      words.length >= 2 &&
        words.every((w) => /^[\p{Script=Arabic} ]+$/u.test(w)),
    );
    assert.ok(introduction(v, ar).includes(words[0]));
    const tail = new TextDecoder().decode(supplement(key, len));
    const xref = Number(tail.split("startxref\n").pop().split("\n")[0]);
    assert.equal(tail.slice(xref - len, xref - len + 4), "xref");
    assert.ok(
      tail.includes("/Prev " + prev + " ") && tail.includes("/ActualText"),
    );
    assert.equal(supplement(key, len - 1).length, 0);
  }
});
test("byte ranges across the original and copyright line agree with full downloads", async () => {
  const key = [...files.keys()][0],
    n = index[key][0],
    source = new Uint8Array(n).fill(70),
    tag = "1".repeat(32);
  const raw = JSON.stringify({
    release: "study-s1",
    files: [...files.keys()].map((k) => [k, index[k][0], tag]),
  });
  const meta = { size: n, etag: tag };
  const env = {
    ENVIRONMENT: "production",
    STUDY_PIN: createHash("sha256").update(raw).digest("hex"),
    STUDY: {
      get: async (k, opts) => {
        if (k.startsWith("indexes/"))
          return {
            size: raw.length,
            arrayBuffer: async () => Buffer.from(raw),
          };
        const { offset, length } = opts.range || { offset: 0, length: n };
        assert.ok(offset + length <= n);
        return {
          ...meta,
          body: new Response(source.slice(offset, offset + length)).body,
        };
      },
      head: async () => meta,
    },
  };
  const request = (range, method = "GET") =>
    deliver(
      new Request("https://kuwaitibooks.com/download/" + key, {
        method,
        headers: range ? { Range: range } : {},
      }),
      env,
      key,
      true,
    );
  const ref = Buffer.concat([source, supplement(key, n)]);
  assert.equal(
    (await request(null, "HEAD")).headers.get("content-length"),
    String(ref.length),
  );
  assert.deepEqual(Buffer.from(await (await request()).arrayBuffer()), ref);
  for (const [start, end] of [
    [0, 14],
    [n - 5, n + 10],
    [n, n + 23],
    [ref.length - 17, ref.length - 1],
  ]) {
    const r = await request("bytes=" + start + "-" + end);
    assert.equal(r.status, 206);
    assert.equal(
      r.headers.get("content-range"),
      "bytes " + start + "-" + end + "/" + ref.length,
    );
    assert.deepEqual(
      Buffer.from(await r.arrayBuffer()),
      ref.subarray(start, end + 1),
    );
  }
  assert.equal((await request("bytes=" + ref.length + "-")).status, 416);
});

test("v11 index pages preserve both QR annotations and original page references", () => {
  const added = Object.entries(index).filter(([, row]) => row[6]);
  assert.equal(added.length, 9);
  for (const [slug, [len, next, , , , , [parent, root]]] of added) {
    const tail = new TextDecoder().decode(supplement(slug, len));
    assert.ok(tail.includes("/Annots[25 0 R 26 0 R]"));
    assert.ok(tail.includes("/Contents[27 0 R " + next + " 0 R]"));
    assert.ok(tail.includes("/Parent " + parent + " 0 R"));
    assert.ok(tail.includes("/Root " + root + " 0 R"));
    assert.ok(tail.includes("xref\n22 1\n"));
    assert.ok(
      tail.includes("4.166667 0 0 -4.166667 0 3508 cm 1 0 0 1 0 83 cm"),
    );
  }
});
