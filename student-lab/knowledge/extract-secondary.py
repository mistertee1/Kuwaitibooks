#!/usr/bin/env python3
"""استخراج معرفة قابلة للتوليد لدفعة الثانوي — مختبر الطالب الذكي (كويتي بوكس).

المصدر الوحيد لكل مادة:
  ~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json
  chapters[].title/unit/lessons[].title+points/ideas[].title+questions[].q/a
إثراء اختياري: bundle.json terms (كلمات مفتاحية فقط عند مطابقة المصطلح
لعنوان الفكرة أو حقائقها). لا محتوى من خارج هذه الملفات، لا اختلاق،
لا ادعاء اعتماد رسمي. كل المحاور draft وverified=false.

التحويل:
  chapter -> lesson   (lessonId kw-g{grade}-{track}-{subject}-s1-{chapter_no})
  idea    -> concept  (id {subject}{grade}-{chapter_no}-{index})
  canonicalFacts من إجابات أسئلة الفكرة بعد التنظيف (حذف HTML/SVG،
  بادئات الاختيار، صح./خطأ. المنفردة، التكرار، وأقل من 12 حرفاً،
  وقصّ الطويل جداً عند حد جملة). فكرة بلا حقائق صالحة تُحذف وتُعدّ.
  variants.report فقرة مركبة من الحقائق، variants.qa أزواج q/a المنظفة،
  بقية variants فارغة.

قابل لإعادة التشغيل: python3 extract-secondary.py
يكتب {subject}{grade}-knowledge.json لكل مادة في مجلد السكربت نفسه،
وbatch-secondary-10-12-report.md، ويتحقق آلياً قبل أن يعلن النجاح.
"""
import html
import json
import re
import sys
from pathlib import Path

KNOWLEDGE_DIR = Path(__file__).resolve().parent
MEMOS_DIR = Path.home() / "workspace/kuwait-solved-books/memos"
GENERATED = "2026-12-31"
ACADEMIC_YEAR = "2026-2027"
MIN_FACT_LEN = 12
MAX_FACT_LEN = 500

SUBJECT_AR = {
    "arabic": "اللغة العربية",
    "balagha": "البلاغة",
    "nahw": "النحو",
    "biology": "الأحياء",
    "chemistry": "الكيمياء",
    "physics": "الفيزياء",
    "geology": "الجيولوجيا",
    "maths": "الرياضيات",
    "english": "اللغة الإنجليزية",
    "islamic": "التربية الإسلامية",
    "quran": "القرآن الكريم",
    "it": "تقنية المعلومات",
    "constitution": "الدستور وحقوق الإنسان",
    "kuwait": "الكويت والعالم",
}

# النطاق: بقية 12 + كل 11 + كل 10 (لا الست الجاهزة في 12)
TARGETS = (
    [(12, s) for s in ("constitution", "islamic", "it", "quran")]
    + [(11, s) for s in ("arabic", "balagha", "biology", "chemistry",
                         "english", "geology", "islamic", "it", "maths",
                         "nahw", "physics", "quran")]
    + [(10, s) for s in ("arabic", "balagha", "biology", "chemistry",
                         "english", "islamic", "it", "kuwait", "maths",
                         "nahw", "physics", "quran")]
)

# science لمواد الأحياء/الكيمياء/الفيزياء/الجيولوجيا/الرياضيات في 11 فقط؛
# maths10 common صراحة، والباقي common.
SCIENCE_11 = {"biology", "chemistry", "physics", "geology", "maths"}


def track_for(grade, subject):
    return "science" if grade == 11 and subject in SCIENCE_11 else "common"


STOPWORDS = {
    "في", "من", "إلى", "على", "أن", "إن", "ما", "هو", "هي", "بين", "عند",
    "غير", "كل", "أي", "هذا", "هذه", "ذلك", "التي", "الذي", "مع", "عن",
    "أو", "ثم", "بعد", "قبل", "لدى", "ذو", "ذات", "كان", "يكون", "لا",
    "لم", "لن", "قد", "لقد", "كما", "حتى", "إذا", "إذ", "لدى", "نحو",
    "the", "and", "for", "with", "from", "that", "this",
}

DIACRITICS = re.compile(r"[ً-ٰٟ]")


def normalize_for_match(text):
    """تطبيع للمطابقة فقط (لا يغيّر النص المعروض)."""
    t = DIACRITICS.sub("", str(text).lower())
    t = re.sub(r"[إأآا]", "ا", t)
    t = t.replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي")
    return t


def tokens(text):
    words = re.findall(r"[A-Za-z]+|[\u0621-\u064A]+", normalize_for_match(text))
    return {w for w in words if len(w) >= 3 and w not in STOPWORDS}


SVG_BLOCK = re.compile(r"<svg\b.*?</svg\s*>", re.I | re.S)
SCRIPT_STYLE = re.compile(r"<(script|style)\b.*?</\1\s*>", re.I | re.S)
HTML_TAG = re.compile(r"</?[a-zA-Z][^>]*>")
CHOICE_PREFIX = re.compile(r"^\s*\(?\s*[أبجدهabcd]\s*\)\s*")
MARK_PREFIX = re.compile(r"^\s*\(?\s*[✓✗×]\s*\)?\s*[؛:.]?\s*")
VERDICT_PREFIX = re.compile(r"^\s*(صحيحة|صحيح|خاطئة|خطأ|صواب|صح)\s*[؛:]\s*")
VERDICT_SENTENCE = re.compile(r"^\s*(صحيحة|صحيح|خاطئة|خطأ|صواب|صح)\s*\.\s+(?=\S)")
STANDALONE_VERDICT = re.compile(r"^\s*(صحيحة|صحيح|خاطئة|خطأ|صواب|صح)\s*[.؛]?\s*$")
TRAILING_CHOICE = re.compile(r"\s*الإجابة\s*\(?\s*[أبجدهabcd]\s*\)?\s*\.?\s*$")
TRAILING_MARK = re.compile(r"\s*\(\s*[✓✗×]\s*\)\s*\.?\s*$")


def clean_text(raw, keep_standalone_verdict=False):
    """تنظيف نص من المصدر: HTML/SVG، بادئات اختيار، مسافات.

    ملاحظة: `<` و`>` عوامل مقارنة في الرياضيات وتقنية المعلومات وليست
    HTML، فلا تُحذف إلا الوسوم الحقيقية <tag>...</tag>.
    """
    t = html.unescape(str(raw or ""))
    t = SVG_BLOCK.sub(" ", t)
    t = SCRIPT_STYLE.sub(" ", t)
    t = HTML_TAG.sub(" ", t)
    t = t.replace("`", "")
    t = re.sub(r"\s+", " ", t).strip()
    if not keep_standalone_verdict and STANDALONE_VERDICT.match(t):
        return ""
    # بادئات الاختيار/العلامات/الحكم قد تتكرر (مثل «(✗)؛ بل...»)
    for _ in range(3):
        new = CHOICE_PREFIX.sub("", t)
        new = MARK_PREFIX.sub("", new)
        new = VERDICT_PREFIX.sub("", new)
        new = VERDICT_SENTENCE.sub("", new)
        new = new.lstrip("؛: ").strip()
        if new == t:
            break
        t = new
    t = TRAILING_CHOICE.sub("", t)
    t = TRAILING_MARK.sub("", t)
    t = re.sub(r"\s+([،؛:؟!%)\]])", r"\1", t)
    t = re.sub(r"\s+\.(?!\.)", ".", t)  # لا تلصق نقاط فراغ الإكمال (....)
    t = re.sub(r"([(\\[])\s+", r"\1", t)
    return t.strip()


def truncate_at_sentence(text, limit=MAX_FACT_LEN):
    if len(text) <= limit:
        return text
    cut = text[:limit]
    bounds = [m.end() for m in re.finditer(r"[.؛؟!]\s", cut)]
    if bounds and bounds[-1] >= MIN_FACT_LEN:
        return cut[: bounds[-1]].strip()
    return cut.rsplit(" ", 1)[0].strip()


def dedupe_key(text):
    return re.sub(r"\s+", " ", normalize_for_match(text)).strip(" .؛،")


def build_keywords(idea_title, chapter, facts, terms):
    """كلمات مفتاحية من عنوان الفكرة ونقاط دروس الفصل (+ terms مطابقة)."""
    keywords, seen = [], set()

    def add(kw):
        kw = clean_text(kw).strip(" .؛،")
        if len(kw) < 3 or len(kw) > 80:
            return
        key = dedupe_key(kw)
        if key and key not in seen:
            seen.add(key)
            keywords.append(kw)

    for chunk in re.split(r"[—–\-:؛،/()«»\"]+", idea_title):
        add(chunk)
    title_tokens = tokens(idea_title)
    for lesson in chapter.get("lessons", []) or []:
        for point in lesson.get("points", []) or []:
            if title_tokens & tokens(point):
                add(point)
    # إثراء terms: مصطلح يظهر في العنوان أو الحقائق
    haystack = normalize_for_match(idea_title + " " + " ".join(facts))
    terms_used = 0
    for entry in terms:
        term = clean_text(entry.get("term", ""))
        base = re.sub(r"\s*\([^)]*\)\s*$", "", term).strip()
        if base and len(base) >= 3 and normalize_for_match(base) in haystack:
            before = len(keywords)
            add(base)
            if len(keywords) > before:
                terms_used += 1
    if not keywords:
        add(idea_title)
    return keywords[:10], terms_used


def extract_subject(grade, subject):
    src_dir = MEMOS_DIR / f"{subject}-{grade}-s1"
    src_rel = f"workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json"
    data = json.loads((src_dir / "data.json").read_text(encoding="utf-8"))
    terms = []
    bundle_path = src_dir / "bundle.json"
    if bundle_path.exists():
        bundle = json.loads(bundle_path.read_text(encoding="utf-8"))
        terms = bundle.get("terms", []) or []

    track = track_for(grade, subject)
    chapters = data.get("chapters", []) or []
    lessons_out = []
    dropped = []          # (chapter_no, idea_title)
    short_answers = 0     # إجابات حُذفت من الحقائق لقصرها/كونها حكماً منفرداً
    duplicate_answers = 0
    terms_enriched_concepts = 0
    total_ideas = total_questions = 0

    for chapter in chapters:
        chapter_no = chapter.get("chapter_no")
        concepts = []
        for idx, idea in enumerate(chapter.get("ideas", []) or [], start=1):
            total_ideas += 1
            idea_title = clean_text(idea.get("title", ""))
            facts, seen_facts, qa, seen_qa = [], set(), [], set()
            for q in idea.get("questions", []) or []:
                total_questions += 1
                q_clean = clean_text(q.get("q", ""))
                a_qa = clean_text(q.get("a", ""), keep_standalone_verdict=True)
                if q_clean and a_qa:
                    key = dedupe_key(q_clean + "||" + a_qa)
                    if key not in seen_qa:
                        seen_qa.add(key)
                        qa.append({"q": q_clean, "a": a_qa})
                fact = truncate_at_sentence(clean_text(q.get("a", "")))
                if len(fact) < MIN_FACT_LEN:
                    short_answers += 1
                    continue
                key = dedupe_key(fact)
                if key in seen_facts:
                    duplicate_answers += 1
                    continue
                seen_facts.add(key)
                facts.append(fact)
            if not facts:
                dropped.append((chapter_no, idea_title))
                continue
            keywords, terms_used = build_keywords(
                idea_title, chapter, facts, terms)
            if terms_used:
                terms_enriched_concepts += 1
            report = " ".join(
                f if f.endswith((".", "؛", "؟", "!", ":", ")", "]", "»"))
                else f + "."
                for f in facts)
            concepts.append({
                "id": f"{subject}{grade}-{chapter_no}-{idx}",
                "title": idea_title,
                "keywords": keywords,
                "canonicalFacts": facts,
                "variants": {
                    "detailed": [],
                    "report": [report],
                    "simplified": [],
                    "qa": qa,
                    "examples": [],
                    "applications": [],
                    "projectIdeas": [],
                },
                "visualIds": [],
                "references": [{
                    "sourceId": src_rel,
                    "printedPages": [],
                    "pdfPages": [],
                    "verified": False,
                    "note": (
                        f"مصدرنا: {src_rel} — الفصل {chapter_no} "
                        f"«{clean_text(chapter.get('title', ''))}»، "
                        f"فكرة «{idea_title}»؛ صفحات الكتاب المطبوعة غير "
                        f"مسجلة في هذا المصدر فتُركت فارغة ولم تُخمن، "
                        f"ولم تُطابق المحاور بالكتاب صفحة بصفحة في هذه الدفعة"
                    ),
                }],
                "reviewStatus": "draft",
            })
        lessons_out.append({
            "lessonId": f"kw-g{grade}-{track}-{subject}-s1-{chapter_no}",
            "lesson": str(chapter_no),
            "grade": grade,
            "track": track,
            "subject": subject,
            "semester": 1,
            "academicYear": ACADEMIC_YEAR,
            "title": clean_text(chapter.get("title", "")),
            "unit": clean_text(chapter.get("unit", "")),
            "bookPrintedPages": [],
            "concepts": concepts,
        })

    concepts_count = sum(len(l["concepts"]) for l in lessons_out)
    facts_count = sum(len(c["canonicalFacts"])
                      for l in lessons_out for c in l["concepts"])
    empty_chapters = [l["lesson"] for l in lessons_out if not l["concepts"]]

    known_gaps = [
        "أرقام صفحات الكتاب المطبوعة غير مسجلة في data.json فتُركت bookPrintedPages وprintedPages فارغة ولم تُخمن",
        "كل المحاور draft وverified=false: لم تُطابق بالكتاب صفحة بصفحة في هذه الدفعة، ولا ادعاء اعتماد رسمي من الوزارة",
        "variants detailed/simplified/examples/applications/projectIdeas فارغة؛ المتاح report وqa فقط",
        f"حُذفت {short_answers} إجابة من canonicalFacts لقصرها عن {MIN_FACT_LEN} حرفاً أو كونها حكماً منفرداً (صح./خطأ.)، وبقيت في variants.qa بسياق سؤالها",
    ]
    if duplicate_answers:
        known_gaps.append(
            f"حُذفت {duplicate_answers} إجابة مكررة داخل الفكرة نفسها من canonicalFacts")
    if dropped:
        known_gaps.append(
            f"حُذفت {len(dropped)} فكرة بلا حقائق صالحة بعد التنظيف "
            f"(عناوينها في تقرير الدفعة)")
    if empty_chapters:
        known_gaps.append(
            f"فصول بلا محاور باقية بعد الحذف: {', '.join(empty_chapters)}")

    doc = {
        "schemaVersion": 1,
        "generated": GENERATED,
        "subject": subject,
        "subject_ar": SUBJECT_AR[subject],
        "grade": grade,
        "track": track,
        "semester": 1,
        "academicYear": ACADEMIC_YEAR,
        "provenance": (
            f"مستخرج آلياً بسكربت knowledge/extract-secondary.py من مصدرنا "
            f"فقط: {src_rel} ({len(chapters)} فصلاً، {total_ideas} فكرة، "
            f"{total_questions} سؤالاً)؛ كل فصل درس وكل فكرة محور، "
            f"والحقائق من إجابات أسئلة الفكرة بعد التنظيف. كلمات مفتاحية "
            f"مُثراة من bundle.json terms عند مطابقة المصطلح لعنوان الفكرة "
            f"أو حقائقها ({terms_enriched_concepts} محوراً)؛ لم يُستخدم "
            f"quick لأن فقرة التقرير مركبة من الحقائق نفسها. "
            f"لا محتوى من خارج هذه الملفات."
        ),
        "rules": [
            "الحقائق من إجابات أسئلة ملخصنا فقط، بأرقامها كما في المصدر؛ لا مصدر خارجي ولا اختلاق",
            "أرقام صفحات الكتاب المطبوعة غير موجودة في مصدرنا فتُركت bookPrintedPages فارغة ولم تُخمن",
            "كل المحاور draft وverified=false؛ لا مطابقة بالكتاب صفحة بصفحة في هذه الدفعة",
            "لا ادعاء اعتماد رسمي من الوزارة",
        ],
        "knownGaps": known_gaps,
        "lessons": lessons_out,
        "lessonsCount": len(lessons_out),
        "conceptsCount": concepts_count,
        "canonicalFactsCount": facts_count,
    }
    stats = {
        "grade": grade, "subject": subject, "track": track,
        "lessons": len(lessons_out), "concepts": concepts_count,
        "facts": facts_count, "dropped": dropped,
        "short": short_answers, "duplicates": duplicate_answers,
        "terms_enriched": terms_enriched_concepts,
        "ideas_in": total_ideas, "questions_in": total_questions,
    }
    return doc, stats


def validate(doc, stats):
    """تحقق آلي: عدّات مطابقة، لا حقائق فارغة/HTML، معرّفات فريدة."""
    errors = []
    concepts = [c for l in doc["lessons"] for c in l["concepts"]]
    if doc["lessonsCount"] != len(doc["lessons"]):
        errors.append("lessonsCount mismatch")
    if doc["conceptsCount"] != len(concepts):
        errors.append("conceptsCount mismatch")
    facts = [f for c in concepts for f in c["canonicalFacts"]]
    if doc["canonicalFactsCount"] != len(facts):
        errors.append("canonicalFactsCount mismatch")
    ids = [c["id"] for c in concepts] + [l["lessonId"] for l in doc["lessons"]]
    if len(ids) != len(set(ids)):
        errors.append("duplicate ids")
    for c in concepts:
        if not c["canonicalFacts"]:
            errors.append(f"{c['id']}: empty canonicalFacts")
        if not c["variants"]["report"] or not c["variants"]["report"][0].strip():
            errors.append(f"{c['id']}: empty report")
        if not c["variants"]["qa"]:
            errors.append(f"{c['id']}: empty qa")
        if c["reviewStatus"] != "draft":
            errors.append(f"{c['id']}: reviewStatus not draft")
        for f in c["canonicalFacts"]:
            if not f.strip() or len(f) < MIN_FACT_LEN:
                errors.append(f"{c['id']}: short/empty fact {f!r}")
            if HTML_TAG.search(f) or "<svg" in f.lower():
                errors.append(f"{c['id']}: HTML in fact {f!r}")
        for pair in c["variants"]["qa"]:
            if HTML_TAG.search(pair["q"]) or HTML_TAG.search(pair["a"]):
                errors.append(f"{c['id']}: HTML in qa")
        for ref in c["references"]:
            if ref["verified"] is not False or ref["printedPages"]:
                errors.append(f"{c['id']}: reference verified/pages wrong")
    for l in doc["lessons"]:
        if l["bookPrintedPages"] != []:
            errors.append(f"{l['lessonId']}: bookPrintedPages not empty")
    if stats["concepts"] + len(stats["dropped"]) != stats["ideas_in"]:
        errors.append("concepts + dropped != ideas in source")
    return errors


def main():
    all_stats, failures = [], []
    for grade, subject in TARGETS:
        try:
            doc, stats = extract_subject(grade, subject)
        except Exception as exc:  # مادة تعذرت: تُسجل ولا توقف البقية
            failures.append((grade, subject, f"{type(exc).__name__}: {exc}"))
            print(f"FAIL {subject}{grade}: {exc}", file=sys.stderr)
            continue
        errors = validate(doc, stats)
        if errors:
            failures.append((grade, subject, "; ".join(errors[:10])))
            print(f"INVALID {subject}{grade}: {errors[:5]}", file=sys.stderr)
            continue
        out = KNOWLEDGE_DIR / f"{subject}{grade}-knowledge.json"
        out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n",
                       encoding="utf-8")
        # إعادة قراءة للتأكد أن الملف JSON صالح على القرص
        json.loads(out.read_text(encoding="utf-8"))
        all_stats.append(stats)
        print(f"OK {subject}{grade}: lessons={stats['lessons']} "
              f"concepts={stats['concepts']} facts={stats['facts']} "
              f"dropped={len(stats['dropped'])}")

    write_report(all_stats, failures)
    print(f"\n{len(all_stats)}/{len(TARGETS)} subjects written, "
          f"{len(failures)} failures")
    return 1 if failures else 0


def write_report(all_stats, failures):
    lines = [
        "# تقرير دفعة الثانوي 10–12 — معرفة مختبر الطالب الذكي (كويتي بوكس)",
        "",
        f"تاريخ التوليد: {GENERATED} — الفصل الدراسي الأول {ACADEMIC_YEAR}.",
        "",
        "النطاق: بقية مواد 12 (constitution, islamic, it, quran) + كل مواد 11 "
        "+ كل مواد 10. الست الجاهزة في 12 (biology/chemistry/physics/maths/"
        "arabic/english) لم تُعاد.",
        "",
        "المصدر لكل مادة: `workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json` "
        "فقط (فصول/دروس/أفكار/أسئلة)، وإثراء كلمات مفتاحية من `bundle.json` terms "
        "عند المطابقة. لا محتوى خارجي، لا اختلاق، لا ادعاء اعتماد رسمي. "
        "كل المحاور `draft` و`verified=false` وصفحات الكتاب غير مسجلة في المصدر.",
        "",
        "التحويل: كل chapter درس، وكل idea محور، وcanonicalFacts من إجابات "
        "أسئلة الفكرة بعد تنظيف (HTML/SVG، بادئات اختيار، صح./خطأ. المنفردة، "
        f"تكرار، أقل من {MIN_FACT_LEN} حرفاً، قصّ الطويل عند حد جملة). "
        "فكرة بلا حقائق صالحة حُذفت وعُدّت أدناه. variants.report فقرة من "
        "الحقائق، وvariants.qa أزواج q/a المنظفة، وبقية variants فارغة.",
        "",
        "## التغطية",
        "",
        "| المادة | الصف | المسار | دروس (فصول) | محاور | حقائق | أفكار محذوفة | إجابات قصيرة محذوفة من الحقائق |",
        "|---|---|---|---:|---:|---:|---:|---:|",
    ]
    for s in all_stats:
        lines.append(
            f"| {SUBJECT_AR[s['subject']]} ({s['subject']}{s['grade']}) "
            f"| {s['grade']} | {s['track']} | {s['lessons']} "
            f"| {s['concepts']} | {s['facts']} | {len(s['dropped'])} "
            f"| {s['short']} |")
    lines.append(
        f"| **المجموع** | | | **{sum(s['lessons'] for s in all_stats)}** "
        f"| **{sum(s['concepts'] for s in all_stats)}** "
        f"| **{sum(s['facts'] for s in all_stats)}** "
        f"| **{sum(len(s['dropped']) for s in all_stats)}** "
        f"| **{sum(s['short'] for s in all_stats)}** |")
    lines += ["", "## مواد تعذرت", ""]
    if failures:
        for grade, subject, reason in failures:
            lines.append(f"- {subject}{grade}: {reason}")
    else:
        lines.append("لا شيء — كل المواد الـ28 استُخرجت وكُتبت ملفاتها.")
    lines += ["", "## الأفكار المحذوفة (بلا حقائق صالحة بعد التنظيف)", ""]
    any_dropped = False
    for s in all_stats:
        if s["dropped"]:
            any_dropped = True
            titles = "؛ ".join(f"فصل {ch}: «{t}»" for ch, t in s["dropped"])
            lines.append(f"- {s['subject']}{s['grade']}: {titles}")
    if not any_dropped:
        lines.append("لا شيء.")
    lines += [
        "",
        "## الفجوات المعروفة",
        "",
        "- صفحات الكتاب المطبوعة غير مسجلة في data.json: `bookPrintedPages` و`printedPages` فارغة في كل الملفات، ولم تُخمن.",
        "- لا مطابقة بالكتاب صفحة بصفحة في هذه الدفعة: كل المحاور `draft` و`verified=false`، ولا ادعاء اعتماد رسمي.",
        "- variants detailed/simplified/examples/applications/projectIdeas فارغة؛ المتاح report وqa فقط.",
        "- الحقائق إجابات نموذجية من مذكراتنا: بعضها مرتبط بسياق سؤاله (إكمال فراغ/اختيار) فيُقرأ مع variants.qa، وبعض إجابات الرياضيات خطوات حل لا قضايا لفظية.",
        "- الإجابات القصيرة (أقل من 12 حرفاً) والحكم المنفرد صح./خطأ. حُذفت من canonicalFacts وبقيت في qa بسياقها.",
        "- `<` و`>` في حقائق الرياضيات وتقنية المعلومات عوامل مقارنة من المصدر لا HTML، فبقيت كما هي؛ التحقق الآلي يفحص الوسوم الحقيقية فقط.",
        "- إثراء bundle.json اقتصر على كلمات terms المفتاحية عند المطابقة؛ quick لم يُستخدم لأن فقرة التقرير مركبة من الحقائق نفسها تجنباً للتكرار.",
        "",
        "## التحقق الآلي",
        "",
        "السكربت `extract-secondary.py` يتحقق قبل الكتابة وبعدها: JSON صالح "
        "عند إعادة القراءة، lessonsCount/conceptsCount/canonicalFactsCount "
        "مطابقة للمحتوى، لا حقائق فارغة أو أقصر من 12 حرفاً، لا وسوم HTML/SVG "
        "في الحقائق أو qa، معرّفات فريدة، report وqa غير فارغين لكل محور، "
        "والمحاور + المحذوفة = أفكار المصدر. إعادة التشغيل: "
        "`python3 extract-secondary.py` (يعيد كتابة الملفات وهذا التقرير).",
        "",
    ]
    (KNOWLEDGE_DIR / "batch-secondary-10-12-report.md").write_text(
        "\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
