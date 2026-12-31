import { files } from "./study-model.mjs";
import { studyRelease } from "./study-delivery.mjs";

// A reviewer must verify the same edition and question order in both files.
// Empty until that check is documented. Never infer approval from naming.
const reviews = [];
export async function pairLink(
  item,
  env,
  records = reviews,
  manifest = studyRelease,
) {
  try {
    const hits = records.filter(
      (r) => r.solved === item.slug || r.training === item.slug,
    );
    if (hits.length !== 1) return "";
    const r = hits[0],
      a = files.get(r.solved),
      b = files.get(r.training);
    if (
      !a ||
      !b ||
      a.edition !== "solved" ||
      b.edition !== "unsolved" ||
      r.reviewed !== true ||
      r.orderMatched !== true ||
      r.term !== "s1" ||
      !r.edition?.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
      !/^([a-f0-9]{64})$/.test(r.revision) ||
      !["grade", "track", "subject", "key", "model"].every((k) => a[k] === b[k])
    )
      return "";
    const other = item.slug === a.slug ? b : a;
    if (
      records.filter(
        (row) => row.solved === other.slug || row.training === other.slug,
      ).length !== 1
    )
      return "";
    const active = await manifest(env);
    if (!active?.has(a.slug) || !active.has(b.slug)) return "";
    const stamp = JSON.stringify(
      [a, b].map((v) => [
        v.slug,
        active.get(v.slug).size,
        active.get(v.slug).etag,
      ]),
    );
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(stamp),
    );
    const revision = Array.from(new Uint8Array(bytes), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    if (revision !== r.revision) return "";
    const label =
      other === a ? "راجع الإجابات بعد المحاولة" : "جرّب الأسئلة دون حل";
    return (
      '<a class="action" href="/study/' + other.slug + '/">' + label + "</a>"
    );
  } catch {
    return "";
  }
}
