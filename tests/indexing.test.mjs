import { test } from "node:test";
import assert from "node:assert/strict";
import { local, id } from "./local.mjs";

// Miniflare dispatch does not open an external URL. Only this reserved .invalid hostname can simulate indexability.
test("an isolated sitemap tracks publication, holds and withdrawal only at the configured HTTPS origin", async (t) => {
  const x = await local({ simulateIndexing: true });
  t.after(() => x.mf.dispose());
  const root = "https://library.invalid";
  const request = (path, base = root) => x.mf.dispatchFetch(base + path);
  const map = async (base = root) => {
    const response = await request("/sitemap.xml", base);
    assert.equal(response.status, 200);
    const xml = await response.text();
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1]);
  };
  const links = [root + "/", root + "/books/" + id + "/"];
  assert.deepEqual(await map(), []);
  await x.publish();
  assert.deepEqual(await map(), links);
  assert.ok(
    (await (await request("/robots.txt")).text()).includes(
      "Sitemap: " + root + "/sitemap.xml",
    ),
  );
  for (const base of ["http://library.invalid", "https://other.invalid"]) {
    assert.deepEqual(await map(base), []);
    assert.match(
      await (await request("/robots.txt", base)).text(),
      /Disallow: \/\s*$/,
    );
  }
  for (const path of [
    "/api/v1/books",
    "/api/v1/search?q=physics",
    "/api/v1/books/" + id + "/preview",
  ]) {
    const res = await request(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
  }
  await x.db.exec("INSERT INTO tasks(version,reason) VALUES(1,'hold')");
  assert.deepEqual(await map(), []);
  assert.equal(
    (await request("/api/v1/books/" + id + "/download")).status,
    404,
  );
  await x.db.exec("UPDATE tasks SET closed=CURRENT_TIMESTAMP");
  assert.deepEqual(await map(), links);
  await x.db.exec("UPDATE versions SET state='withdrawn'");
  assert.deepEqual(await map(), []);
  assert.equal((await request("/api/v1/books/" + id + "/preview")).status, 404);
});
