// Knowledge inventory for the admin lab section, computed from the real
// shipped directory (never estimated). Review states recorded by admins in
// lab_knowledge_review overlay the inventory; nothing here approves content
// automatically and no private book files or storage keys are exposed.
import base from "../student-lab/web/directory.json" with { type: "json" };
import { directory } from "../student-lab/web/literary.mjs";

export const LAB_TEMPLATES = [
  { id: "layout-0", name: "عصري" },
  { id: "layout-1", name: "رسمي" },
  { id: "layout-2", name: "تحريري" },
  { id: "layout-3", name: "بطاقات" },
  { id: "layout-4", name: "إبداعي" },
];
export const LAB_COLOR_COUNT = 20;

export function knowledgeInventory() {
  const dir = directory(base);
  const byGrade = new Map();
  let lessons = 0,
    axes = 0,
    suspendedAxes = 0,
    lessonsWithFacts = 0;
  const subjects = dir.map((s) => {
    let sAxes = 0,
      sSuspended = 0;
    for (const [, facts, topicAxes] of s.topics) {
      lessons++;
      if (facts?.length) lessonsWithFacts++;
      for (const [, suspended] of topicAxes || []) {
        axes++;
        sAxes++;
        if (suspended) {
          suspendedAxes++;
          sSuspended++;
        }
      }
    }
    const g = byGrade.get(s.grade) || {
      grade: s.grade, subjects: 0, lessons: 0, axes: 0, suspendedAxes: 0,
    };
    g.subjects++;
    g.lessons += s.topics.length;
    g.axes += sAxes;
    g.suspendedAxes += sSuspended;
    byGrade.set(s.grade, g);
    return {
      grade: s.grade,
      subject: s.id,
      name: s.name,
      lessons: s.topics.length,
      axes: sAxes,
      suspendedAxes: sSuspended,
      // Draft under review unless an admin review record says otherwise.
      state: "reviewing",
    };
  });
  return {
    semester: 1,
    subjects: subjects.length,
    lessons,
    axes,
    suspendedAxes,
    lessonsWithFacts,
    finallyApproved: 0,
    note: "المحتوى مسودة قيد المراجعة؛ لا اعتماد نهائي تلقائي ولا اعتماد وزاري مدّعى",
    priorityGrades: [...byGrade.values()].sort((a, b) => b.grade - a.grade),
    subjectRows: subjects.sort(
      (a, b) => b.grade - a.grade || a.subject.localeCompare(b.subject),
    ),
    templates: LAB_TEMPLATES,
    colorCombinations: LAB_TEMPLATES.length * LAB_COLOR_COUNT,
  };
}

export async function knowledgeReport(db) {
  const inventory = knowledgeInventory();
  let reviews = [];
  let available = true;
  try {
    reviews = (
      await db
        .prepare(
          "SELECT source_id,lesson_id,state,evidence,reviewer,version,updated_at FROM lab_knowledge_review ORDER BY updated_at DESC LIMIT 200",
        )
        .all()
    ).results;
  } catch {
    available = false;
  }
  const overlay = new Map(reviews.map((r) => [r.source_id, r]));
  for (const row of inventory.subjectRows) {
    const key = "g" + row.grade + "-" + row.subject;
    const r = overlay.get(key);
    if (r) {
      row.state = r.state;
      row.reviewVersion = r.version;
      row.reviewedAt = r.updated_at;
    }
  }
  inventory.finallyApproved = inventory.subjectRows.filter(row => row.state === "approved").length;
  return { ...inventory, reviews, reviewTableAvailable: available };
}
