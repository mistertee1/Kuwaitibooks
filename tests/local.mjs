import { readFileSync, readdirSync } from "node:fs";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { generateKeyPair, SignJWT, exportJWK } from "jose";
import { createHash } from "node:crypto";

export const id = "g12-s1-science-physics-student-e1";
export const key =
  "published/2026-2027/sem-1/grade-12/science/physics/e1/v1.pdf";
export const schema = readdirSync("migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync("migrations/" + name, "utf8").trim())
  .join("\n");
export async function pdf() {
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= 3; i++) {
    const p = doc.addPage([560, 740]),
      green = rgb(0.03, 0.4, 0.35),
      ink = rgb(0.08, 0.18, 0.21);
    p.drawRectangle({ x: 0, y: 660, width: 560, height: 80, color: green });
    p.drawText("KUWAITI BOOKS     /     READER TEST", {
      x: 38,
      y: 694,
      size: 15,
      font,
      color: rgb(1, 1, 1),
    });
    p.drawText("Physics    /    0" + i, {
      x: 38,
      y: 580,
      size: 36,
      font,
      color: ink,
    });
    p.drawText("Local test page. No curriculum content.", {
      x: 38,
      y: 540,
      size: 16,
      color: ink,
    });
    for (let j = 0; j < 25; j++)
      p.drawLine({
        start: { x: 38 + j * 16, y: 180 },
        end: { x: 380, y: 200 + j * 11 },
        thickness: 1.8,
        color: green,
      });
    p.drawText(String(i), { x: 510, y: 44, size: 18, font });
  }
  return doc.save();
}
export async function local({
  port = 0,
  assets = false,
  staging = false,
  consoleScript = "",
  qrTest = false,
  activityTest = false,
  simulateIndexing = false,
  trialIndex = "",
  seed = true,
} = {}) {
  if (
    consoleScript &&
    (port !== 0 || staging || trialIndex || assets || simulateIndexing || seed)
  )
    throw Error("Isolated console requires a private, empty fixture");
  if (simulateIndexing && (port !== 0 || staging))
    throw Error("Indexing fixture requires a private, ephemeral worker");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = {
    ...(await exportJWK(publicKey)),
    alg: "RS256",
    kid: "local",
    use: "sig",
  };
  const issuer = "https://local-test.cloudflareaccess.com";
  const token = (role, opts = {}) =>
    new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "local" })
      .setIssuedAt()
      .setIssuer(opts.iss || issuer)
      .setAudience(opts.aud || "local")
      .setSubject(role)
      .setExpirationTime(opts.exp || "10m")
      .sign(privateKey);
  const bundle = consoleScript
    ? null
    : await build({
        entryPoints: [staging ? "worker/staging.ts" : "worker/index.ts"],
        bundle: true,
        format: "esm",
        target: "es2022",
        platform: "browser",
        write: false,
      });
  const origin = consoleScript
    ? "https://admin.kuwaitibooks.com"
    : "http://127.0.0.1:" + (port || 8795);
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      port,
      host: "127.0.0.1",
      workers: [
        {
          name: "kb",
          compatibilityDate: "2026-12-01",
          modules: true,
          script: consoleScript || bundle.outputFiles[0].text,
          ...(assets
            ? {
                assets: {
                  directory: "dist",
                  binding: "ASSETS",
                  run_worker_first: true,
                  routerConfig: { has_user_worker: true },
                },
              }
            : {}),
          bindings: {
            ...(activityTest && consoleScript
              ? { ACTIVITY_ENABLED: "true" }
              : {}),
            ENVIRONMENT: staging
              ? "staging"
              : consoleScript || simulateIndexing
                ? "production"
                : "local",
            ...(simulateIndexing
              ? { PUBLIC_ORIGIN: "https://library.invalid" }
              : {}),
            ...(trialIndex ? { REVIEW_INDEX: trialIndex } : {}),
            ADMIN_ORIGIN: origin,
            ACCESS_ISSUER: issuer,
            ACCESS_AUD: "local",
          },
          outboundService: async (req) =>
            req.url === issuer + "/cdn-cgi/access/certs"
              ? Response.json({ keys: [jwk] })
              : new Response(null, { status: 403 }),
          d1Databases:
            activityTest && consoleScript
              ? ["DB", "ACTIVITY_DB"]
              : qrTest && consoleScript
                ? ["DB", "QR_DB"]
                : ["DB"],
          r2Buckets: consoleScript
            ? []
            : trialIndex
              ? ["BOOKS", "REVIEW_BOOKS"]
              : ["BOOKS"],
        },
      ],
    }),
  );
  try {
    await mf.ready;
    const db = await mf.getD1Database("DB"),
      bucket = consoleScript ? null : await mf.getR2Bucket("BOOKS");
    // D1 exec separates statements by line. Keep trigger bodies intact.
    const statements = (
      staging
        ? schema.replace("CHECK(url LIKE", "CHECK(url='/about/' OR url LIKE")
        : schema
    )
      .replace(/\n/g, " ")
      .split(/; (?=CREATE|INSERT|DROP)/)
      .map((s) => s.trim().replace(/;$/, ""))
      .filter(Boolean);
    await db.batch(
      statements
        .filter((s) => !s.startsWith("PRAGMA"))
        .map((s) => db.prepare(s)),
    );
    if (!seed) return { mf, db, bucket, origin, token };
    const data = await pdf();
    const obj = await bucket.put(key, data);
    await db
      .prepare(
        "INSERT INTO inventory(object_key,etag,bytes,pages,state,sha256) VALUES (?,?,?,3,'clean',?)",
      )
      .bind(
        key,
        obj.etag,
        data.length,
        createHash("sha256").update(data).digest("hex"),
      )
      .run();
    await db.exec(`INSERT INTO years VALUES('2026-2027');
INSERT INTO subjects VALUES('physics','الفيزياء');
INSERT INTO curriculum VALUES(1,'2026-2027',12,1,'science','physics');
INSERT INTO sources VALUES(1,'عينة اختبار محلية','https://elibrary.moe.edu.kw/',CURRENT_TIMESTAMP);
INSERT INTO books VALUES('${id}',1,'student','الأولى','الفيزياء • عينة اختبار','الفيزياء فيزياء physics فيز الثاني عشر',1);
INSERT INTO versions VALUES(1,'${id}',1,2,'test only','test','test','draft');
UPDATE versions SET state='reviewing';
INSERT INTO admins(subject,role) VALUES('analyst','analyst'),('reviewer','reviewer'),('second','reviewer'),('publisher','publisher'),('catalog','catalog'),('owner','owner');`);
    async function publish() {
      await db.exec(`INSERT INTO reviews(version,reviewer,evidence) VALUES(1,'reviewer','test'),(1,'second','test');
UPDATE versions SET state='approved';
UPDATE versions SET state='published';`);
    }
    return { mf, db, bucket, token, origin, publish, data };
  } catch (err) {
    await mf.dispose();
    throw err;
  }
}
