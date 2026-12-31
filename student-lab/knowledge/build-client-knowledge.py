#!/usr/bin/env python3
"""يبني client/src/knowledge-all.ts من ملفات {subject}{grade}-knowledge.json (110 ملفات).
يُشغَّل من مجلد knowledge:  python3 build-client-knowledge.py <مسار knowledge-all.ts>
لا يخترع محتوى: ينقل الدروس والمحاور والحقائق والصيغ والأسئلة كما هي،
مع حذف التكرار فقط (report المطابقة للحقائق، وكلمات مفتاحية طويلة جداً).
وحدات/ملاحظات دروس مواد 12 الست تُستعاد من knowledge12.ts السابق إن وُجد بجانب الهدف."""
import glob, json, os, re, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "knowledge-all.ts"
AR = re.compile(r"[؀-ۿ]")
LATIN = re.compile(r"[A-Za-z]{2,}")


def english_part(text):
    """الجزء الإنجليزي من عنوان مختلط مثل «الوحدة الأولى: بيتي — My House»."""
    if not text:
        return ""
    parts = re.split(r"\s+[—–-]\s+", text)
    for p in reversed(parts):
        p = p.strip(" :：")
        if LATIN.search(p) and not AR.search(p):
            return p
    return text if LATIN.search(text) and not AR.search(text) else ""


def clean_qa(qa, english, cap=2):
    out = []
    for item in qa or []:
        if isinstance(item, dict):
            q, a = str(item.get("q", "")).strip(), str(item.get("a", "")).strip()
        else:
            s = str(item).strip()
            m = re.split(r"\s+—\s+ج:\s*", s, maxsplit=1)
            if len(m) == 2:
                q, a = m[0].strip(), m[1].strip()
            else:
                continue
        q = re.sub(r"^س:\s*", "", q)
        a = re.sub(r"^ج:\s*", "", a)
        if english and AR.search(q) and not LATIN.search(q):
            continue
        if q and a and [q, a] not in out:
            out.append([q, a])
        if len(out) >= cap:
            break
    return out


def facts_joined(facts):
    return " ".join(f if f.rstrip().endswith((".", "؟", "!")) else f + "." for f in facts)


# وحدات أحياء/كيمياء/فيزياء 12 وملاحظة دروس الأحياء المعلّقة:
# من تقارير الدفعات batch-*-report.md وسجل المعرفة (ملفات JSON لا تحمل unit لهذه المواد)
UNIT12 = {}
for _codes, _unit in [
    (["1-1","1-2","1-3","1-4","1-5"], "الوحدة الأولى: الجهاز العصبي"),
    (["2-1","2-2","2-3","2-4","2-5","2-6"], "الوحدة الثانية: التنظيم الهرموني والتكاثر"),
    (["3-1","3-2","3-3"], "الوحدة الثالثة: الجهاز المناعي")]:
    for _c in _codes: UNIT12[("biology", _c)] = _unit
for _codes, _unit in [
    (["1-1","1-2","1-3"], "سلوك الغازات"), (["2-1","2-2","2-3"], "قوانين الغازات"),
    (["3-1","3-2","3-3"], "سرعة التفاعل والاتزان"), (["4-1","4-2","4-3"], "وصف الأحماض والقواعد")]:
    for _c in _codes: UNIT12[("chemistry", _c)] = _unit
for _codes, _unit in [
    (["1-1","1-2","1-3"], "الفصل الأول: الشغل والطاقة"),
    (["2-1","2-2"], "الفصل الثاني: الحركة الدورانية"),
    (["3-1","3-2"], "الفصل الثالث: كمية الحركة")]:
    for _c in _codes: UNIT12[("physics", _c)] = _unit
NOTE12 = {("biology", c): "درس معلّق حسب خطة التوزيع المتاحة وبانتظار تحقق نهائي من التوجيه الرسمي؛ ليس ضمن مراجعة الامتحان الأساسية الحالية."
          for c in ["2-1", "2-2", "2-3"]}
prev_units, prev_notes = UNIT12, NOTE12

subjects, per_grade = [], {}
tot = dict(lessons=0, concepts=0, facts=0, sourceChecked=0, draft=0, suspended=0)
for path in sorted(glob.glob("*-knowledge.json")):
    d = json.load(open(path, encoding="utf-8"))
    grade, subj = d["grade"], d["subject"]
    english = subj == "english"
    lessons, n_concepts, n_facts, statuses = [], 0, 0, set()
    for les in d["lessons"]:
        concepts = []
        for c in les["concepts"]:
            v = c.get("variants") or {}
            facts = [str(f).strip() for f in c.get("canonicalFacts") or [] if str(f).strip()]
            report = [str(r).strip() for r in v.get("report") or [] if str(r).strip()]
            if " ".join(report).strip() == facts_joined(facts).strip():
                report = []
            simplified = [str(s).strip() for s in v.get("simplified") or [] if str(s).strip()]
            examples = [str(e).strip() for e in v.get("examples") or [] if str(e).strip()]
            keywords = []
            for k in c.get("keywords") or []:
                k = str(k).strip()
                if k and len(k) <= 48 and k not in keywords:
                    keywords.append(k)
            concept = {"id": c["id"], "title": c["title"], "keywords": keywords[:4], "facts": facts}
            if english:
                concept["titleEn"] = english_part(c["title"]) or "Key Point"
            if report:
                concept["report"] = report
            if simplified:
                concept["simplified"] = simplified
            if examples:
                concept["examples"] = examples
            qa = clean_qa(v.get("qa"), english, 2 if grade <= 9 else 1)
            if qa:
                concept["qa"] = qa
            if c.get("suspendedNote"):
                concept["suspendedNote"] = c["suspendedNote"]
                tot["suspended"] += 1
            status = c.get("reviewStatus", "draft")
            statuses.add(status)
            tot["sourceChecked" if status == "source_checked" else "draft"] += 1
            concepts.append(concept)
            n_concepts += 1
            n_facts += len(facts)
        code = str(les.get("lesson") or len(lessons) + 1)
        lesson = {"code": code, "title": les["title"],
                  "unit": les.get("unit") or prev_units.get((subj, code), "") if grade == 12 else les.get("unit", ""),
                  "concepts": concepts}
        if english:
            lesson["titleEn"] = english_part(les["title"]) or english_part(les.get("unit", "")) or "English Lesson"
            lesson["unitEn"] = english_part(les.get("unit", "")) or "Semester 1"
        if les.get("bookPrintedPages"):
            lesson["bookPages"] = les["bookPrintedPages"]
        note = prev_notes.get((subj, code)) if grade == 12 else None
        if note:
            lesson["lessonNote"] = note
        lessons.append(lesson)
    review = "source_checked" if statuses == {"source_checked"} else "draft"
    subjects.append({"id": subj, "nameAr": d["subject_ar"], "grade": grade,
                     "track": d.get("track", "common"), "reviewStatus": review,
                     "conceptsCount": n_concepts, "factsCount": n_facts, "lessons": lessons})
    g = per_grade.setdefault(grade, dict(grade=grade, subjects=0, lessons=0, concepts=0, facts=0))
    g["subjects"] += 1; g["lessons"] += len(lessons); g["concepts"] += n_concepts; g["facts"] += n_facts
    tot["lessons"] += len(lessons); tot["concepts"] += n_concepts; tot["facts"] += n_facts

subjects.sort(key=lambda s: (s["grade"], s["id"]))
stats = {"files": len(subjects), **tot, "approved": 0,
         "perGrade": [per_grade[g] for g in sorted(per_grade)]}
header = f"""// قاعدة معرفة مختبر الطالب الذكي — كل الصفوف 1–12، الفصل الأول 2026-2027.
// مولّدة آلياً بسكربت knowledge/build-client-knowledge.py من {stats['files']} ملف معرفة
// مستخرجة من كتبنا وملخصاتنا وحزمنا وسكريبتاتنا (workspace/your_files/kuwaitibooks-student-lab-final/knowledge).
// المجموع: {tot['lessons']} درساً/فصلاً، {tot['concepts']} محوراً، {tot['facts']} حقيقة.
// الحالة بصدق: أحياء 12 source_checked ({tot['sourceChecked']} محوراً)، وكل الباقي draft
// ({tot['draft']} محوراً)، والمعتمد نهائياً (approved) صفر، ولا ادعاء اعتماد رسمي.
// المحاور المعلّقة/الإثرائية موسومة suspendedNote ولا تُقدَّم كداخلة في الاختبار.
// حيث report فارغة ففقرة التقرير هي canonicalFacts نفسها (تجنباً لتكرار التخزين).
// لا تُحرَّر يدوياً؛ أعد توليدها من المصدر.
export interface KConcept {{
  id: string; title: string; titleEn?: string; keywords: string[];
  facts: string[]; report?: string[]; simplified?: string[];
  examples?: string[]; qa?: [string, string][]; suspendedNote?: string;
}}
export interface KLesson {{
  code: string; title: string; titleEn?: string; unit: string; unitEn?: string;
  bookPages?: number[]; lessonNote?: string; concepts: KConcept[];
}}
export interface KSubject {{
  id: string; nameAr: string; grade: number; track: string;
  reviewStatus: "source_checked" | "draft";
  conceptsCount: number; factsCount: number; lessons: KLesson[];
}}
export const KNOWLEDGE_STATS = {json.dumps(stats, ensure_ascii=False)};
export const KNOWLEDGE: KSubject[] = """
body = json.dumps(subjects, ensure_ascii=False, separators=(",", ":"))
helpers = """;
export const subjectsForGrade = (grade: number): KSubject[] =>
  KNOWLEDGE.filter((s) => s.grade === grade);
export const findSubject = (grade: number, id: string): KSubject | undefined =>
  KNOWLEDGE.find((s) => s.grade === grade && s.id === id);
/** مواد المسار الأدبي 11/12 غير الموجودة في مصادرنا — معلنة «قيد الإعداد» بلا محتوى مختلق. */
export const PENDING_SUBJECTS: Record<number, { id: string; nameAr: string }[]> = {
  11: [
    { id: "french", nameAr: "اللغة الفرنسية (أدبي)" },
    { id: "geography", nameAr: "الجغرافيا (أدبي)" },
    { id: "history", nameAr: "التاريخ (أدبي)" },
    { id: "psychology", nameAr: "علم النفس والاجتماع (أدبي)" },
    { id: "statistics", nameAr: "الإحصاء (أدبي)" },
    { id: "maths-arts", nameAr: "الرياضيات (أدبي)" },
  ],
  12: [
    { id: "french", nameAr: "اللغة الفرنسية (أدبي)" },
    { id: "geography", nameAr: "الجغرافيا (أدبي)" },
    { id: "history", nameAr: "التاريخ (أدبي)" },
    { id: "philosophy", nameAr: "الفلسفة (أدبي)" },
    { id: "psychology", nameAr: "علم النفس (أدبي)" },
    { id: "statistics", nameAr: "الإحصاء (أدبي)" },
    { id: "maths-arts", nameAr: "الرياضيات (أدبي)" },
  ],
};
"""
with open(OUT, "w", encoding="utf-8") as f:
    f.write(header + body + helpers)
print(json.dumps(stats, ensure_ascii=False))
print("bytes", os.path.getsize(OUT))
