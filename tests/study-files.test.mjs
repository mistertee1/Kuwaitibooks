import assert from "node:assert/strict";
import test from "node:test";
import { studyAvailable, studyFile } from "../worker/study-files.ts";

const pin = "a".repeat(64) + ":" + "b".repeat(32);
const id = "kuwaiti-books-biology-12-s1-memo-solved";
const rows = Array.from({ length: 474 }, (_, i) => ({
  id: i ? "kuwaiti-books-" + letters(i) + "-11-s1-terms" : id,
  bytes: 8,
  etag: "c".repeat(32),
}));

function letters(i) {
  let result = "";
  while (i) {
    i--;
    result = String.fromCharCode(97 + (i % 26)) + result;
    i = Math.floor(i / 26);
  }
  return result;
}

function env() {
  const pdf = new TextEncoder().encode("%PDF-1.7");
  return {
    ENVIRONMENT: "staging",
    STUDY_INDEX: pin,
    REVIEW_BOOKS: {
      async get(key, options) {
        if (key.startsWith("indexes/")) {
          assert.equal(options.onlyIf.etagMatches, "b".repeat(32));
          return {
            etag: "b".repeat(32),
            size: 50000,
            body: new ReadableStream(),
            async json() {
              return rows;
            },
          };
        }
        assert.equal(key, id + ".pdf");
        assert.equal(options.onlyIf.etagMatches, "c".repeat(32));
        return {
          etag: "c".repeat(32),
          body: options.range
            ? pdf.slice(
                options.range.offset,
                options.range.offset + options.range.length,
              )
            : pdf,
        };
      },
      async head(key) {
        assert.equal(key, id + ".pdf");
        return { etag: "c".repeat(32), size: 8, httpEtag: '"test"' };
      },
    },
  };
}

test("study files are staging-only and pinned, with byte-range support", async () => {
  const e = env();
  assert.equal(await studyAvailable(e), true);
  const production = { ...e, ENVIRONMENT: "production" };
  assert.equal(await studyAvailable(production), false);
  const url = "https://example.test/api/v1/study/" + id;
  const response = await studyFile(
    new Request(url + "/preview", { headers: { Range: "bytes=0-4" } }),
    e,
  );
  assert.equal(response.status, 206);
  assert.equal(await response.text(), "%PDF-");
  const download = await studyFile(new Request(url + "/download"), e);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("Content-Disposition"), /^attachment/);
  await assert.rejects(
    studyFile(new Request(url + "/preview"), production),
    (error) => error.status === 404,
  );
  const unknown = new Request(
    "https://example.test/api/v1/study/unknown/preview",
  );
  await assert.rejects(
    studyFile(unknown, e),
    (error) => error.status === 404,
  );
});
