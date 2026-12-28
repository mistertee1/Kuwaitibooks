import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

test("stage includes the symbols subset, rejects missing CSS fonts and skips console files", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "kb-fonts-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const script = fileURLToPath(
    new URL("../scripts/staging-assets.mjs", import.meta.url),
  );
  const build = () =>
    spawnSync(process.execPath, [script], { cwd, encoding: "utf8" });
  const dir = join(cwd, "dist", "_astro");
  mkdirSync(dir, { recursive: true });
  const name = "manrope-extra-wght-normal.test.woff2";
  writeFileSync(
    join(dir, "Layout.css"),
    '@font-face{src:url("./' + name + '?v=1")}',
  );
  writeFileSync(join(dir, "console.test.js"), "");
  const missing = build();
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /Missing font in staging manifest/);
  writeFileSync(join(dir, name), "staging test");
  const ok = build();
  assert.equal(ok.status, 0, ok.stderr);
  const output = JSON.parse(
    readFileSync(join(cwd, ".private/stage/manifest.json"), "utf8"),
  );
  assert.deepEqual(Object.keys(output).sort(), [
    "/_astro/Layout.css",
    "/_astro/" + name,
  ]);
});
