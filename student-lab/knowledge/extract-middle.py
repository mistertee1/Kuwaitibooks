#!/usr/bin/env python3
"""استخراج معرفة «مختبر الطالب الذكي — كويتي بوكس» لدفعة المتوسط (صفوف 6-9).

المصدر الوحيد: ~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json
(chapters[].title/unit/lessons[].title+points/ideas[].title+questions[].q/a)
وإثراء اختياري من bundle.json (terms فقط عند مطابقة المصطلح لعنوان الفكرة).
bundle.quick لا يُستخدم: فحصه أظهر أن أجسامه في حزم عدة تجميع حرفي لإجابات
الأفكار أو شظايا حلول لا تطابق فكرتها (مثال maths-8)، فإضافته تلوث الحقائق.

كل chapter -> lesson، وكل idea -> concept، والحقائق من إجابات أسئلة الفكرة
بعد التنظيف. لا محتوى خارج هذه الملفات، لا ادعاء اعتماد، الكل draft.

التشغيل: python3 extract-middle.py
يكتب {subject}{grade}-knowledge.json (36 ملفاً) وbatch-middle-6-9-report.md
بجوار هذا السكربت، ويتحقق آلياً قبل الكتابة وبعدها.
"""
import html
import json
import re
import sys
from pathlib import Path

MEMOS = Path.home() / "workspace/kuwait-solved-books/memos"
OUT = Path(__file__).resolve().parent
GRADES = [6, 7, 8, 9]
SUBJECTS = {
    "arabic": "اللغة العربية",
    "digital": "المهارات الرقمية",
    "english": "اللغة الإنجليزية",
    "home": "الاقتصاد المنزلي",
    "islamic": "التربية الإسلامية",
    "kuwait": "الدراسات الاجتماعية",
    "maths": "الرياضيات",
    "quran": "القرآن الكريم",
    "science": "العلوم",
}
MIN_FACT = 12      # حذف القصير جداً أقل من 12 حرفاً
MAX_FACT = 320     # قصّ الإجابة الطويلة جداً عند حد جملة

# تقييم يدوي لعينة من 3 مواد (يُملأ بعد قراءة المخرجات فعلياً)
MANUAL_SAMPLE = """## عينة يدوية (3 مواد قُرئت من المخرجات)

- **science6** (القياس/الحركة): الحقائق إجابات نموذجية سليمة بصياغتها الأصلية
  («المساحة؛ لأنها تنتج من ضرب طول في طول»، «السرعة = ٥٠٠ ÷ ١٠ = ٥٠ م/ث»)،
  وإثراء المصطلحات أضاف تعريفات عامة لبعض المحاور («الحركة: تغير موضع الجسم…»)
  لا كلها (محور الكميات الأساسية والمشتقة بلا تعريف لأن المصطلح مفرد والعنوان
  جمع). فقرة التقرير مركبة من الحقائق بترتيبها وتبدأ غالباً بإجابة مثال لا
  بتعريف — صالحة مسودة، تحتاج تنقيح أسلوب قبل العرض النهائي.
- **maths8** (المجموعات والعلاقة): أغلب الحقائق حلول أمثلة محددة
  («س = {٢، ٣، ٤، ٥}») لا قواعد عامة، والمصطلحات المطابقة أضافت تعريفين
  («المجموعة الجزئية: مجموعة كل عناصرها في مجموعة أخرى»). صالحة كأمثلة محلولة
  داخل تقرير، وتوليد تقرير مفاهيمي منها وحدها ضعيف. لا SVG ولا HTML في
  المخرجات رغم fig_svg في المصدر، وبادئات الاختيار محذوفة من الحقائق وباقية في qa.
- **english9** (الكتابة/المفردات): المحتوى إنجليزي LTR كما في المصدر؛ حقائق
  الكتابة مخططات وفقرات نموذجية كاملة (فقرة التقرير تجميع نموذجين)، وحقائق
  المفردات ترجمات كلمات («explorer — المستكشف») لأن إجاباتها كذلك. صالحة كنماذج
  كتابة وقوائم مفردات أكثر منها حقائق تقرير، ولا إثراء مصطلحات لأن فصول
  المادة بالأوراق ومصطلحات الحزمة بالوحدات.

الخلاصة: البنية والتنظيف والعدّات سليمة، والجودة متفاوتة بحسب طبيعة المادة:
العلوم والاجتماعيات والإسلاميات والقرآن حقائقها تقريرية أكثر، والرياضيات
والإنجليزية حقائقها أمثلة/نماذج/مفردات. الكل draft ويحتاج مراجعة مختص قبل
أي رفع، وفقرات التقرير تنقيح أسلوب قبل العرض النهائي."""

TAG_RE = re.compile(r"</?[a-zA-Z!][^>]*>")
CHOICE_RE = re.compile(r"^(?:[أبجد]\)|[a-dA-D]\)|\([أبجد]\)|\([a-dA-D]\))\s*")
MARK_RE = re.compile(r"^(?:\([✗✓]\)|[✗✓])\s*")
VERDICT_RE = re.compile(r"^(?:صح|خطأ|صحيحة|خاطئة|صحيح|True|False)\s*[.؛:]\s*")
MODEL_RE = re.compile(r"^نموذج\s*:\s*")


def clean(text, for_fact=False):
    """تنظيف نص من المصدر: حذف SVG، تحويل الوسوم الحرفية (محتوى درس HTML في
    digital9) إلى ‹...› حفظاً للمحتوى دون markup، فك كيانات HTML، توحيد مسافات.
    للحقائق أيضاً: حذف بادئات الاختيار والعلامات و«صح./خطأ.» و«نموذج:»."""
    s = str(text or "")
    s = re.sub(r"<svg.*?</svg>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<(/?)([a-zA-Z!][^>]*)>", r"‹\1\2›", s)
    s = html.unescape(s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([.،؛؟!:])", r"\1", s)
    if for_fact:
        s = MARK_RE.sub("", s)
        s = CHOICE_RE.sub("", s)
        s = MODEL_RE.sub("", s)
        m = VERDICT_RE.match(s)
        if m and len(s[m.end():]) >= MIN_FACT:
            s = s[m.end():]
        s = s.strip(" -–—")
    return s.strip()


def truncate_long(s):
    if len(s) <= MAX_FACT:
        return s, False
    cut = max(s.rfind(p, 0, MAX_FACT) for p in ".!؟؛")
    if cut >= 160:
        return s[:cut + 1].strip(), True
    return s[:MAX_FACT].rsplit(" ", 1)[0].strip(), True


def norm_key(s):
    return re.sub(r"[\s.،؛؟!:«»()\[\]{}—–-]+", "", s)


def keywords_for(idea_title, chapter):
    kws = []
    for seg in re.split(r"[—–:/،؛|]", clean(idea_title)):
        seg = seg.strip(" -")
        if len(seg) >= 3 and seg not in kws:
            kws.append(seg)
    kws = kws[:3]
    title_words = {w for w in re.findall(r"[\w؀-ۿ]+", idea_title) if len(w) >= 3}
    scored = []
    for lesson in chapter.get("lessons", []):
        for point in lesson.get("points", []):
            p = clean(point)
            words = {w for w in re.findall(r"[\w؀-ۿ]+", p) if len(w) >= 3}
            overlap = len(title_words & words)
            if overlap and p not in kws:
                scored.append((-overlap, p))
    for _, p in sorted(scored):
        if len(kws) >= 6:
            break
        if p not in kws:
            kws.append(p)
    if len(kws) < 2:
        ct = clean(chapter.get("title", ""))
        if ct and ct not in kws:
            kws.append(ct)
    return kws


def report_paragraph(facts):
    parts = []
    for f in facts:
        parts.append(f if f[-1:] in ".!؟" else f + ".")
    return " ".join(parts)


def extract(subject, grade):
    src_dir = MEMOS / f"{subject}-{grade}-s1"
    data = json.loads((src_dir / "data.json").read_text(encoding="utf-8"))
    bundle_path = src_dir / "bundle.json"
    terms = []
    if bundle_path.exists():
        terms = json.loads(bundle_path.read_text(encoding="utf-8")).get("terms", [])

    stats = {"chapters": 0, "ideas": 0, "questions": 0, "concepts": 0,
              "facts": 0, "dropped_ideas": [], "short_answers": 0,
              "dup_answers": 0, "truncated": 0, "term_facts": 0}
    lessons = []
    for chapter in data.get("chapters", []):
        stats["chapters"] += 1
        ch_no = chapter.get("chapter_no", stats["chapters"])
        concepts = []
        for idx, idea in enumerate(chapter.get("ideas", []), start=1):
            stats["ideas"] += 1
            facts, seen, qa = [], set(), []
            for q in idea.get("questions", []):
                stats["questions"] += 1
                qq, aa = clean(q.get("q")), clean(q.get("a"))
                if qq and aa:
                    qa.append({"q": qq, "a": aa})
                fact = clean(q.get("a"), for_fact=True)
                if len(fact) < MIN_FACT or not re.search(r"[A-Za-z؀-ۿ]", fact):
                    stats["short_answers"] += 1
                    continue
                fact, was_trunc = truncate_long(fact)
                stats["truncated"] += was_trunc
                if norm_key(fact) in seen:
                    stats["dup_answers"] += 1
                    continue
                seen.add(norm_key(fact))
                facts.append(fact)
            # إثراء مصطلحات: مصطلح يرد في عنوان الفكرة وفصله يطابق فصلنا
            # (مطابقة مرنة: «الفصل الأول: X» أو «الوحدة الأولى» مقابل عنوان الفصل)
            def chapter_match(term_chapter):
                a, b = clean(term_chapter), clean(chapter.get("title", ""))
                return not a or a == b or a in b or b in a

            def add_term(t):
                term, definition = clean(t.get("term")), clean(t.get("def"), for_fact=True)
                fact = f"{term}: {definition}"
                if len(term) < 3 or len(fact) < MIN_FACT or norm_key(fact) in seen:
                    return False
                if any(norm_key(definition) in norm_key(f) for f in facts):
                    return False
                seen.add(norm_key(fact))
                facts.append(fact)
                stats["term_facts"] += 1
                return True

            added_terms = 0
            for t in terms:
                if added_terms >= 2:
                    break
                if clean(t.get("term")) not in clean(idea.get("title", "")):
                    continue
                if not chapter_match(t.get("chapter", "")):
                    continue
                added_terms += add_term(t)
            # إنقاذ فكرة مفردات بلا حقائق صالحة بمصطلحات فصلها (إجاباتها كلمات مفردة)
            title_l = clean(idea.get("title", "")).lower()
            if not facts and ("vocab" in title_l or "مفردات" in title_l):
                for t in terms:
                    if added_terms >= 4:
                        break
                    if chapter_match(t.get("chapter", "")) and clean(t.get("chapter", "")):
                        added_terms += add_term(t)
            # إنقاذ أخير: مصطلح يساوي كلمة الإجابة نفسها (مفردات إنجليزي 7/8:
            # فصولها بالأوراق ومصطلحاتها بالوحدات فلا مطابقة فصل موثوقة)
            if not facts:
                answers = {clean(q.get("a"), for_fact=True).rstrip(".").split("—")[0].strip().lower()
                           for q in idea.get("questions", [])}
                for t in terms:
                    if added_terms >= 4:
                        break
                    if clean(t.get("term")).lower() in answers:
                        added_terms += add_term(t)
            if not facts:
                stats["dropped_ideas"].append(clean(idea.get("title", "")))
                continue
            refs = [{
                "sourceId": (f"workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json"
                             f" — الفصل {ch_no}: {clean(chapter.get('title',''))}"
                             f"، الفكرة: {clean(idea.get('title',''))}"),
                "printedPages": [], "pdfPages": [], "verified": False,
                "note": ("مستخرج آلياً من إجابات ملخصنا في data.json؛ صفحات الكتاب المطبوعة "
                         "غير مسجلة في هذا المصدر فتُركت فارغة، وverified=false لأن "
                         "المطابقة للكتاب صفحة بصفحة لم تُجرَ"),
            }]
            if added_terms:
                refs.append({
                    "sourceId": (f"workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/bundle.json"
                                 " — terms (تعريف مصطلح مطابق لعنوان الفكرة)"),
                    "printedPages": [], "pdfPages": [], "verified": False,
                    "note": "إثراء من مصطلحات ملخصنا؛ صفحات الكتاب غير مسجلة في هذا المصدر",
                })
            concepts.append({
                "id": f"{subject}{grade}-{ch_no}-{idx}",
                "title": clean(idea.get("title", "")),
                "keywords": keywords_for(idea.get("title", ""), chapter),
                "canonicalFacts": facts,
                "variants": {
                    "detailed": [],
                    "report": [report_paragraph(facts)],
                    "simplified": [],
                    "qa": qa,
                    "examples": [],
                    "applications": [],
                    "projectIdeas": [],
                },
                "visualIds": [],
                "references": refs,
                "reviewStatus": "draft",
            })
            stats["concepts"] += 1
            stats["facts"] += len(facts)
        lessons.append({
            "lessonId": f"kw-g{grade}-common-{subject}-s1-{ch_no}",
            "lesson": str(ch_no),
            "grade": grade,
            "track": "common",
            "subject": subject,
            "semester": 1,
            "academicYear": "2026-2027",
            "title": clean(chapter.get("title", "")),
            "unit": clean(chapter.get("unit", "")),
            "bookPrintedPages": [],
            "concepts": concepts,
        })

    known_gaps = [
        "أرقام صفحات الكتاب المطبوعة غير مسجلة في data.json فتُركت bookPrintedPages فارغة ولم تُخمن",
        "الحقائق من إجابات أسئلة ملخصنا كما هي؛ بعضها حلول أمثلة أو إجابات نموذجية لا قواعد عامة، وتحتاج مراجعة مختص قبل أي رفع عن draft",
        "فقرات variants.report مركبة آلياً من حقائق المحور بترتيبها دون إضافة خارجية؛ تحتاج تنقيح أسلوب قبل العرض النهائي",
        "bundle.quick لم يُستخدم: أجسامه في حزم عدة تجميع لإجابات الأفكار أو شظايا لا تطابق فكرتها؛ الإثراء من terms المطابقة فقط",
    ]
    if stats["dropped_ideas"]:
        known_gaps.append(
            f"{len(stats['dropped_ideas'])} فكرة حُذفت لعدم بقاء حقائق صالحة بعد التنظيف: "
            + "؛ ".join(stats["dropped_ideas"]))
    if stats["short_answers"]:
        known_gaps.append(
            f"{stats['short_answers']} إجابة حُذفت من الحقائق لقصرها عن {MIN_FACT} حرفاً أو خلوها من حروف (بقيت في variants.qa كما هي منظفة)")
    if subject == "digital" and grade == 9:
        known_gaps.append(
            "وسوم HTML في هذا الملف محتوى الدرس نفسه؛ حُوّلت إلى ‹...› حفظاً للمحتوى دون markup قابل للتنفيذ")

    doc = {
        "schemaVersion": 1,
        "generated": "2026-12-31",
        "subject": subject,
        "subject_ar": SUBJECTS[subject],
        "grade": grade,
        "track": "common",
        "semester": 1,
        "academicYear": "2026-2027",
        "provenance": (
            f"مستخرج آلياً من ملخصنا: workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json "
            f"({stats['chapters']} فصول، {stats['ideas']} فكرة، {stats['questions']} سؤالاً بإجاباته)؛ "
            f"كل فصل درس وكل فكرة محور وحقائقها من إجابات أسئلتها بعد التنظيف"
            + (f"، مع {stats['term_facts']} تعريف مصطلح مطابق من bundle.json (terms)" if stats["term_facts"] else "")
            + ". لا مصدر خارجي."),
        "rules": [
            "الحقائق بصياغة إجابات ملخصنا كما هي دون تبسيط مخل؛ لا مصدر خارجي ولا اختلاق",
            "أرقام صفحات الكتاب المطبوعة غير موجودة في المصدر فتُركت bookPrintedPages فارغة ولم تُخمن",
            "كل المحاور draft وverified=false: الاستخراج آلي من ملخصنا ولم تُجرَ مطابقة للكتاب صفحة بصفحة",
            "لا ادعاء اعتماد رسمي من الوزارة",
        ],
        "knownGaps": known_gaps,
        "lessons": lessons,
        "lessonsCount": len(lessons),
        "conceptsCount": stats["concepts"],
        "canonicalFactsCount": stats["facts"],
    }
    return doc, stats


def verify(doc, subject, grade):
    errs = []
    concepts = [c for l in doc["lessons"] for c in l["concepts"]]
    facts = [f for c in concepts for f in c["canonicalFacts"]]
    if doc["lessonsCount"] != len(doc["lessons"]):
        errs.append("lessonsCount")
    if doc["conceptsCount"] != len(concepts):
        errs.append("conceptsCount")
    if doc["canonicalFactsCount"] != len(facts):
        errs.append("canonicalFactsCount")
    ids = [c["id"] for c in concepts] + [l["lessonId"] for l in doc["lessons"]]
    if len(ids) != len(set(ids)):
        errs.append("duplicate ids")
    for c in concepts:
        if not c["canonicalFacts"] or any(len(f) < MIN_FACT for f in c["canonicalFacts"]):
            errs.append(f"empty/short fact {c['id']}")
        if c["reviewStatus"] != "draft":
            errs.append(f"reviewStatus {c['id']}")
        if len(c["variants"]["report"]) != 1 or not c["variants"]["report"][0]:
            errs.append(f"report {c['id']}")
        for text in c["canonicalFacts"] + c["variants"]["report"]:
            if TAG_RE.search(text):
                errs.append(f"HTML in {c['id']}: {text[:60]}")
        for pair in c["variants"]["qa"]:
            if TAG_RE.search(pair["q"]) or TAG_RE.search(pair["a"]):
                errs.append(f"HTML in qa {c['id']}")
    for l in doc["lessons"]:
        if l["bookPrintedPages"] != []:
            errs.append(f"pages {l['lessonId']}")
    if errs:
        raise SystemExit(f"VERIFY FAIL {subject}{grade}: {errs[:10]}")


def main():
    rows = []
    for grade in GRADES:
        for subject in SUBJECTS:
            doc, stats = extract(subject, grade)
            verify(doc, subject, grade)
            out = OUT / f"{subject}{grade}-knowledge.json"
            out.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n",
                           encoding="utf-8")
            # إعادة قراءة من القرص: JSON صالح والعدّات مطابقة
            back = json.loads(out.read_text(encoding="utf-8"))
            verify(back, subject, grade)
            rows.append((subject, grade, stats))
            print(f"{subject}{grade}: lessons={doc['lessonsCount']} "
                  f"concepts={doc['conceptsCount']} facts={doc['canonicalFactsCount']} "
                  f"dropped={len(stats['dropped_ideas'])} terms={stats['term_facts']}")

    tot = lambda k: sum(s[k] for _, _, s in rows)
    lines = [
        "# تقرير دفعة المعرفة: المتوسط صفوف 6–9 — فصل أول 2026-2027",
        "",
        "أداة «مختبر الطالب الذكي — كويتي بوكس» فقط. لم يُلمس Space ولا موقع ولا مستودع، "
        "ولم يُستخدم مصدر خارج ملفاتنا. الاستخراج بسكربت `extract-middle.py` القابل لإعادة التشغيل.",
        "",
        "## المصدر والطريقة",
        "",
        "- المصدر لكل مادة: `~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json` "
        "(chapters/lessons/ideas/questions)؛ كل فصل درس وكل فكرة محور وحقائقها من إجابات أسئلتها.",
        "- التنظيف: حذف HTML/SVG (وسوم HTML في digital9 محتوى درس فحُوّلت إلى ‹...›)، حذف بادئات "
        "الاختيار «ب)» ونحوها و«صح./خطأ.» و«نموذج:»، حذف التكرار والقصير عن 12 حرفاً، قصّ الطويل "
        "جداً (>320 حرفاً) عند حد جملة.",
        "- الإثراء من `bundle.json`: terms فقط عند ورود المصطلح في عنوان الفكرة ومطابقة فصله. "
        "quick لم يُستخدم لأن أجسامه في حزم عدة تجميع حرفي لإجابات الأفكار أو شظايا حلول لا تطابق "
        "فكرتها (تحقق فعلي في maths-8 وغيرها)، فإضافته تكرر أو تلوث.",
        "- `variants.report` فقرة مركبة من حقائق المحور، و`variants.qa` أزواج q/a الأصلية منظفة "
        "من HTML/SVG فقط (ببادئاتها وأحكامها كما هي)، وبقية variants فارغة. الكل `draft` و"
        "`verified=false` و`bookPrintedPages=[]` لأن صفحات الكتاب غير مسجلة في المصدر.",
        "",
        "## التغطية",
        "",
        "| المادة | الصف | الملف | دروس (فصول) | محاور | حقائق | أفكار محذوفة | تعريفات مصطلحات مضافة |",
        "|---|---:|---|---:|---:|---:|---:|---:|",
    ]
    for subject, grade, s in rows:
        lines.append(
            f"| {SUBJECTS[subject]} ({subject}) | {grade} | `{subject}{grade}-knowledge.json` "
            f"| {s['chapters']} | {s['concepts']} | {s['facts']} "
            f"| {len(s['dropped_ideas'])} | {s['term_facts']} |")
    lines += [
        f"| **المجموع (36 مادة/صف)** | | | **{tot('chapters')}** | **{tot('concepts')}** "
        f"| **{tot('facts')}** | **{sum(len(s['dropped_ideas']) for _,_,s in rows)}** "
        f"| **{tot('term_facts')}** |",
        "",
        "## الفجوات",
        "",
        f"- إجابات قصيرة (<12 حرفاً) حُذفت من الحقائق وبقيت في qa: {tot('short_answers')}؛ "
        f"مكررة حُذفت: {tot('dup_answers')}؛ طويلة قُصّت عند حد جملة: {tot('truncated')}.",
        "- صفحات الكتاب المطبوعة غير مسجلة في أي مصدر من الـ36؛ لا تخمين.",
        "- حقائق الرياضيات والإنجليزية (الكتابة) كثير منها حلول أمثلة/نماذج لا قواعد عامة؛ "
        "وحقائق العلوم والاجتماعيات والإسلاميات والقرآن تقريرية أكثر. كلها draft وتحتاج مراجعة "
        "مختص قبل أي رفع، وفقرات التقرير تحتاج تنقيح أسلوب قبل العرض النهائي.",
        "- لا مادة تعذرت: الـ36 كلها وُجدت data.json صالحة واستُخرجت.",
    ]
    dropped = [(f"{sub}{g}", t) for sub, g, s in rows for t in s["dropped_ideas"]]
    if dropped:
        lines.append("- الأفكار المحذوفة لعدم بقاء حقائق صالحة: "
                     + "؛ ".join(f"{k}: {t}" for k, t in dropped) + ".")
    else:
        lines.append("- لا فكرة حُذفت: كل الأفكار بقي لها حقائق صالحة بعد التنظيف.")
    lines += [
        "",
        "## التحقق الآلي",
        "",
        "- كل ملف أُعيدت قراءته بـ`json.load` بعد الكتابة؛ العدّات (lessons/concepts/facts) "
        "مطابقة للمحتوى؛ لا معرفات مكررة؛ لا حقائق فارغة أو أقصر من 12 حرفاً؛ لا وسوم HTML/SVG "
        "في الحقائق أو فقرات التقرير أو qa؛ كل محور له فقرة تقرير واحدة ومرجع بمصدره و"
        "`reviewStatus=draft`.",
        "",
        MANUAL_SAMPLE,
        "",
    ]
    (OUT / "batch-middle-6-9-report.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"TOTAL lessons={tot('chapters')} concepts={tot('concepts')} facts={tot('facts')} "
          f"dropped={sum(len(s['dropped_ideas']) for _,_,s in rows)} terms={tot('term_facts')} "
          f"short={tot('short_answers')} dup={tot('dup_answers')} trunc={tot('truncated')}")


if __name__ == "__main__":
    sys.exit(main())
