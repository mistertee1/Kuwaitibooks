#!/usr/bin/env python3
"""Extract primary (grades 1-5) student-lab knowledge from our own memo data.

Sources (only):
  ~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json
  ~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/bundle.json
  (bundle.json is used ONLY to enrich keywords with matching term names;
   canonical facts come exclusively from idea question answers in data.json.)

Outputs (next to this script):
  {subject}{grade}-knowledge.json   for 8 subjects x grades 1-5 = 40 files
  batch-primary-1-5-report.md

Re-runnable:  python3 extract-primary.py
No external content, no invented facts, no claim of official approval.
Every concept stays reviewStatus="draft" and every reference verified=false.
"""
import html
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
MEMOS = Path.home() / "workspace" / "kuwait-solved-books" / "memos"

SUBJECTS = {
    "arabic": "اللغة العربية",
    "digital": "المهارات الرقمية",
    "english": "اللغة الإنجليزية",
    "islamic": "التربية الإسلامية",
    "maths": "الرياضيات",
    "quran": "القرآن الكريم",
    "science": "العلوم",
    "watani": "التربية الوطنية",
}
GRADES = [1, 2, 3, 4, 5]
MIN_FACT_LEN = 6
MAX_FACT_LEN = 300

STOPWORDS = {
    # Arabic function / question words
    "في", "من", "إلى", "الى", "على", "عن", "ما", "ماذا", "كيف", "لماذا",
    "متى", "أين", "اين", "هل", "هو", "هي", "بين", "عند", "بعد", "قبل",
    "مع", "غير", "كل", "أي", "اي", "هذا", "هذه", "ذلك", "التي", "الذي",
    "أن", "ان", "إن", "لا", "لم", "لن", "ثم", "أو", "او", "و", "يا",
    "درس", "الدرس", "فكرة", "سؤال", "اختر", "أكمل", "اكمل", "عدد",
    # English function words
    "the", "and", "of", "to", "a", "an", "is", "are", "my", "your",
    "i", "we", "you", "he", "she", "it", "in", "on", "at", "for",
    "with", "what", "how", "lesson", "unit",
    # Generic lesson-point verbs / labels that make poor keywords
    "أكتب", "وأكتب", "أرسم", "أصنف", "أقارن", "يتكرر", "الناقص", "يعني",
    "أحدد", "أميز", "أتعرف", "vocabulary", "grammar", "writing", "reading",
}

TAG_RE = re.compile(r"<[a-zA-Z/][^>]*>")
SVG_RE = re.compile(r"<svg\b.*?</svg>", re.S | re.I)
CHOICE_RE = re.compile(r"^\s*[أ-هa-eA-E]\)\s*")
TRUE_FALSE_RE = re.compile(r"^\s*(صحيحة|خاطئة|صحيح|صح|خطأ)\s*[.؛:]\s*")
TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z'\-]*|[\u0621-\u064A\u066E-\u06D3]+")
DIACRITICS_RE = re.compile(r"[\u064B-\u065F\u0670\u0640]")


def clean_text(text):
    """Remove HTML/SVG markup and entities; keep maths < > symbols."""
    if not text:
        return ""
    text = SVG_RE.sub(" ", str(text))
    text = TAG_RE.sub(" ", text)
    text = html.unescape(text)
    text = text.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", text).strip()


def truncate_long(text, limit=MAX_FACT_LEN):
    """Cut a very long answer at a sentence boundary (<= limit chars)."""
    if len(text) <= limit:
        return text, False
    sentences = re.split(r"(?<=[.؟!])\s+", text)
    kept = ""
    for sentence in sentences:
        candidate = (kept + " " + sentence).strip() if kept else sentence.strip()
        if len(candidate) <= limit:
            kept = candidate
        else:
            break
    if not kept:  # first sentence itself is too long: cut at a clause break
        head = text[:limit]
        cut = max(head.rfind("؛"), head.rfind("،"), head.rfind(";"), head.rfind(","))
        kept = head[:cut].strip() if cut > limit // 2 else head.strip()
    return kept.rstrip(" ."), True


def clean_fact(answer):
    """Turn one model answer into a canonical fact, or '' if not usable."""
    text = clean_text(answer)
    text = CHOICE_RE.sub("", text)
    # Drop a leading صح./خطأ./صحيحة. verdict; the explanation after it is
    # the fact. A verdict standing alone leaves nothing -> invalid fact.
    text = TRUE_FALSE_RE.sub("", text)
    text = text.strip(" .")
    text, truncated = truncate_long(text)
    if len(text) < MIN_FACT_LEN or not re.search(r"[^\W_]", text, re.UNICODE):
        return "", truncated
    return text, truncated


def dedupe_key(text):
    return DIACRITICS_RE.sub("", text).strip(" .").lower()


def tokens(text):
    out = []
    for tok in TOKEN_RE.findall(clean_text(text)):
        low = tok.lower()
        if low in STOPWORDS or tok in STOPWORDS:
            continue
        if tok.startswith("و") and tok[1:] in STOPWORDS:
            continue
        if len(tok) < 2 and not re.search(r"[\u0621-\u064A]", tok):
            continue
        if tok not in out:
            out.append(tok)
    return out


def norm_token(tok):
    tok = DIACRITICS_RE.sub("", tok)
    if tok.startswith("ال") and len(tok) > 4:
        tok = tok[2:]
    return tok.lower()


def _add_keyword(keywords, candidate):
    """Append unless present, or a و-prefixed twin of a present keyword."""
    if not candidate or candidate in keywords:
        return
    if candidate.startswith("و") and candidate[1:] in keywords:
        return
    if ("و" + candidate) in keywords:
        keywords.remove("و" + candidate)
    keywords.append(candidate)


def keywords_for(idea_title, chapter, bundle_terms):
    """Keywords from the idea title, matching bundle terms, chapter points."""
    title_tokens = tokens(idea_title)
    keywords = []
    for tok in title_tokens:
        _add_keyword(keywords, tok)
    enriched = False

    # Optional enrichment: term names from bundle.json that match the title.
    title_clean = clean_text(idea_title)
    chapter_title = clean_text(chapter.get("title", ""))
    matches = []
    for term in bundle_terms:
        name = clean_text(term.get("term", ""))
        if len(name) < 3 or name in STOPWORDS:
            continue
        if name in title_clean or title_clean in name:
            same_chapter = clean_text(term.get("chapter", "")) in (
                chapter_title, clean_text(chapter.get("unit", "")))
            matches.append((0 if same_chapter else 1, name))
    for _, name in sorted(matches)[:2]:
        if name not in keywords:
            _add_keyword(keywords, name)
            enriched = True

    # Chapter lesson points: prefer phrases sharing a word with the title.
    title_norm = {norm_token(t) for t in title_tokens}
    points = []
    for lesson in chapter.get("lessons", []):
        for point in lesson.get("points", []):
            point = clean_text(point)
            if point and point not in points:
                points.append(point)
    overlapping = [
        p for p in points
        if title_norm & {norm_token(t) for t in tokens(p)}
    ]
    for point in overlapping[:2]:
        if len(point) <= 50:
            _add_keyword(keywords, point)
    if not overlapping:
        # Still ground keywords in chapter points, with distinctive tokens.
        for point in points:
            for tok in tokens(point):
                if tok.startswith("و") and tok[1:] in STOPWORDS:
                    continue
                if len(tok) >= 4:
                    _add_keyword(keywords, tok)
                    break
            if len(keywords) >= 6:
                break
    return keywords[:10], enriched


def simplified_from(facts):
    """One short sentence from the first fact, meaning unchanged."""
    if not facts:
        return []
    first = facts[0]
    sentence = ""
    for part in re.split(r"(?<=[.؟!])\s+", first):
        sentence = (sentence + " " + part).strip() if sentence else part.strip()
        if len(sentence.rstrip(" .")) >= MIN_FACT_LEN:
            break
    if len(sentence) > 140:
        head = sentence[:140]
        cut = max(head.rfind("؛"), head.rfind("،"), head.rfind(";"), head.rfind(","))
        sentence = head[:cut].strip() if cut > 60 else head.strip()
    sentence = sentence.rstrip(" .")
    if len(sentence) < MIN_FACT_LEN:
        return []
    return [sentence + "."]


def report_from(facts):
    parts = []
    for fact in facts:
        fact = fact.strip()
        parts.append(fact if fact.endswith((".", "؟", "!")) else fact + ".")
    return [" ".join(parts)] if parts else []


def extract(subject, grade):
    src_dir = MEMOS / f"{subject}-{grade}-s1"
    data_path = src_dir / "data.json"
    bundle_path = src_dir / "bundle.json"
    data = json.loads(data_path.read_text(encoding="utf-8"))
    bundle_terms = []
    if bundle_path.exists():
        bundle = json.loads(bundle_path.read_text(encoding="utf-8"))
        bundle_terms = bundle.get("terms", []) or []

    chapters = data.get("chapters", [])
    lessons = []
    deleted = []
    stats = {
        "source_ideas": 0, "source_questions": 0, "concepts": 0,
        "facts": 0, "qa_pairs": 0, "truncated": 0, "bundle_enriched": 0,
    }

    for chapter in chapters:
        chapter_no = chapter.get("chapter_no")
        concepts = []
        for index, idea in enumerate(chapter.get("ideas", []), start=1):
            stats["source_ideas"] += 1
            idea_title = clean_text(idea.get("title", ""))
            facts, seen = [], set()
            qa = []
            for question in idea.get("questions", []):
                stats["source_questions"] += 1
                q_text = clean_text(question.get("q", ""))
                a_text = clean_text(question.get("a", ""))
                if q_text and a_text:
                    pair = f"س: {q_text} — ج: {a_text}"
                    if pair not in qa:
                        qa.append(pair)
                fact, truncated = clean_fact(question.get("a", ""))
                if truncated and fact:
                    stats["truncated"] += 1
                if fact and dedupe_key(fact) not in seen:
                    seen.add(dedupe_key(fact))
                    facts.append(fact)
            if not facts:
                deleted.append(idea_title)
                continue
            keywords, enriched = keywords_for(idea_title, chapter, bundle_terms)
            if enriched:
                stats["bundle_enriched"] += 1
            stats["concepts"] += 1
            stats["facts"] += len(facts)
            stats["qa_pairs"] += len(qa)
            concepts.append({
                "id": f"{subject}{grade}-{chapter_no}-{index}",
                "title": idea_title,
                "keywords": keywords,
                "canonicalFacts": facts,
                "variants": {
                    "detailed": [],
                    "report": report_from(facts),
                    "simplified": simplified_from(facts),
                    "qa": qa,
                    "examples": [],
                    "applications": [],
                    "projectIdeas": [],
                },
                "visualIds": [],
                "references": [{
                    "sourceId": (
                        f"workspace/kuwait-solved-books/memos/"
                        f"{subject}-{grade}-s1/data.json"
                    ),
                    "printedPages": [],
                    "pdfPages": [],
                    "verified": False,
                    "note": (
                        f"من ملخصنا (data.json): الفصل {chapter_no} "
                        f"«{clean_text(chapter.get('title', ''))}»، "
                        f"فكرة {index} «{idea_title}»؛ "
                        "صفحات الكتاب المطبوعة غير مسجلة في هذا المصدر "
                        "فتُركت فارغة ولم تُخمن"
                    ),
                }],
                "reviewStatus": "draft",
            })
        lessons.append({
            "lessonId": f"kw-g{grade}-common-{subject}-s1-{chapter_no}",
            "lesson": str(chapter_no),
            "grade": grade,
            "track": "common",
            "subject": subject,
            "semester": 1,
            "academicYear": "2026-2027",
            "title": clean_text(chapter.get("title", "")),
            "unit": clean_text(chapter.get("unit", "")),
            "bookPrintedPages": [],
            "concepts": concepts,
        })

    known_gaps = [
        "أرقام صفحات الكتاب المطبوعة غير مسجلة في data.json فتُركت "
        "bookPrintedPages فارغة ولم تُخمن",
        "الحقائق من إجابات أسئلة المذكرة النموذجية كما هي بعد تنظيف، "
        "لا نص كتاب حرفي؛ بعضها قصير أو جزء جملة لأنه إجابة سؤال امتحاني، "
        "ويحتاج مراجعة مختص قبل أي رفع عن draft",
        "لا ادعاء اعتماد رسمي من الوزارة",
    ]
    if deleted:
        known_gaps.append(
            f"حُذفت {len(deleted)} فكرة لعدم وجود حقيقة صالحة "
            f"(إجاباتها أقصر من {MIN_FACT_LEN} أحرف بعد التنظيف، "
            "كالأرقام والكلمات المفردة و«صحيحة.» المنفردة): "
            + "؛ ".join(deleted)
        )
    if stats["truncated"]:
        known_gaps.append(
            f"قُصّت {stats['truncated']} إجابة طويلة جداً عند حد جملة "
            f"(سقف {MAX_FACT_LEN} حرفاً للحقيقة)؛ النص الكامل في المصدر"
        )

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
            "مستخرج آلياً بسكربت extract-primary.py من مصدرنا فقط: "
            f"workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json "
            f"({len(chapters)} فصول، {stats['source_ideas']} فكرة، "
            f"{stats['source_questions']} سؤالاً)؛ الحقائق من إجابات أسئلة "
            "كل فكرة بعد تنظيف، وإثراء كلمات مفتاحية فقط من "
            f"bundle.json (terms) عند مطابقة عنوان الفكرة "
            f"({stats['bundle_enriched']} محوراً). لا محتوى من خارج هذه الملفات."
        ),
        "rules": [
            "الحقائق من إجابات مذكرتنا فقط، بأرقامها وصياغتها كما في المصدر "
            "بعد حذف HTML/SVG وبادئات الاختيار و«صح./خطأ.» وحذف التكرار؛ "
            "لا مصدر خارجي ولا اختلاق",
            f"حد أدنى {MIN_FACT_LEN} أحرف للحقيقة (مستوى ابتدائي مبسط قصير)؛ "
            "الفكرة بلا حقيقة صالحة تُحذف وتُعدّ في knownGaps والتقرير",
            "variants.report فقرة مركبة من حقائق المحور نفسه، "
            "وvariants.simplified جملة قصيرة من أول حقيقة دون تغيير المعنى، "
            "وvariants.qa أزواج السؤال/الجواب الأصلية بعد تنظيف HTML فقط",
            "أرقام صفحات الكتاب المطبوعة غير موجودة في مصدرنا فتُركت "
            "bookPrintedPages فارغة ولم تُخمن",
            "كل المحاور draft وكل المراجع verified=false؛ "
            "لا ادعاء اعتماد رسمي من الوزارة",
        ],
        "knownGaps": known_gaps,
        "lessons": lessons,
        "lessonsCount": len(lessons),
        "conceptsCount": stats["concepts"],
        "canonicalFactsCount": stats["facts"],
    }
    stats["deleted"] = len(deleted)
    stats["deleted_titles"] = deleted
    stats["lessons"] = len(lessons)
    return doc, stats


def validate(doc, subject, grade):
    """Automated checks; raises AssertionError on any mismatch."""
    assert doc["lessonsCount"] == len(doc["lessons"])
    concepts = [c for lesson in doc["lessons"] for c in lesson["concepts"]]
    assert doc["conceptsCount"] == len(concepts), (subject, grade)
    facts = [f for c in concepts for f in c["canonicalFacts"]]
    assert doc["canonicalFactsCount"] == len(facts), (subject, grade)
    ids = [c["id"] for c in concepts]
    assert len(ids) == len(set(ids)), f"duplicate ids {subject}{grade}"
    lesson_ids = [lesson["lessonId"] for lesson in doc["lessons"]]
    assert len(lesson_ids) == len(set(lesson_ids))
    for lesson in doc["lessons"]:
        assert lesson["bookPrintedPages"] == []
        assert lesson["track"] == "common" and lesson["grade"] == grade
    for concept in concepts:
        assert concept["reviewStatus"] == "draft"
        assert concept["canonicalFacts"], concept["id"]
        for fact in concept["canonicalFacts"]:
            assert len(fact) >= MIN_FACT_LEN, (concept["id"], fact)
            assert not TAG_RE.search(fact), (concept["id"], fact)
        for key in ("report", "simplified", "qa"):
            for text in concept["variants"][key]:
                assert text.strip() and not TAG_RE.search(text), concept["id"]
        assert concept["variants"]["report"], concept["id"]
        for ref in concept["references"]:
            assert ref["verified"] is False
            assert ref["printedPages"] == [] and ref["pdfPages"] == []
    blob = json.dumps(doc, ensure_ascii=False)
    assert "<svg" not in blob.lower() and "<html" not in blob.lower()


# Filled after manual sampling of 3 subjects (incl. a grade-1 file).
MANUAL_SAMPLE_NOTES = """\
قُرئت يدوياً ثلاثة ملفات (منها صف أول): `science1` و`maths1` و`english3`،
أول فصلين من كل ملف بمحاورهما وحقائقهما ومبسطهما وتقريرهما وأزواج أسئلتهما.

- **علوم 1 (`science1`، 38 محوراً/55 حقيقة):** مناسبة للعمر جداً؛ جمل قصيرة
  محسوسة مثل «الماء والهواء وضوء الشمس والتربة» و«العصفور يطير، والسمكة
  تسبح، والأرنب يقفز»، والمبسط والتقرير يصلحان كما هما تقريباً. حدودها:
  حقائق مفردة بلا سياق مثل «الغذاء» و«الصدفة» (جواب إكمال/اختيار)،
  وحقيقة «لا تأكل ولا تتنفس ولا تنمو» فقدت مرجعها (السيارة) بعد حذف
  «خطأ؛» — يبقى سياقها في `qa`. المحذوف فكرتان فقط.
- **رياضيات 1 (`maths1`، 25 محوراً/28 حقيقة، محذوف 15):** أضعف العينات
  توليدياً رغم سلامتها؛ أغلب الحقائق قوائم قصيرة مثل «تحت، فوق» و«١١، ١٢»
  لأن إجابات المصدر أرقام/كلمات، فالتقرير والمبسط مجرد إعادة لها،
  و15 فكرة أساسية (العددان ٤ و٥، العدد صفر، عبارة الجمع…) محذوفة كلها.
  لا تُستخدم حقائقها وحدها لكتابة تقرير؛ يلزم عنوان المحور وأزواج `qa`
  سياقاً، أو إنقاذ لاحق من نقاط الدروس/المصطلحات بقرار يغيّر القاعدة.
- **إنجليزي 3 (`english3`، 17 محوراً/39 حقيقة، محذوف 3):** نصوص القراءة
  والكتابة جمل كاملة مناسبة للصف الثالث، لكن محاور المفردات حقائقها كلمات
  مفردة (`aquarium`، `sunrise`، `washed`) فتقريرها قائمة كلمات لا فقرة،
  وثلاثة محاور قواعد (come/comes، present simple، want/wants) محذوفة لأن
  إجاباتها كلمات مفردة — فجوة حقيقية في تغطية القواعد.
- **الخلاصة:** الجودة العمرية جيدة (قصير، محسوس، بلا مصطلحات فوق الصف)،
  والضعف بنيوي من طبيعة إجابات الامتحان لا من التنظيف: كلما كانت الإجابة
  اختياراً/إكمالاً قصيراً خرجت الحقيقة جزء جملة. لذلك تبقى كلها `draft`
  وتحتاج مراجعة معلم ابتدائي، وأي توليد تقرير يجب أن يستخدم عنوان المحور
  و`qa` مع الحقائق لا الحقائق وحدها."""


def main():
    rows = []
    for subject in SUBJECTS:
        for grade in GRADES:
            doc, stats = extract(subject, grade)
            validate(doc, subject, grade)
            out = HERE / f"{subject}{grade}-knowledge.json"
            out.write_text(
                json.dumps(doc, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            # Re-read from disk: the written file itself must be valid JSON
            # with matching counts.
            validate(json.loads(out.read_text(encoding="utf-8")), subject, grade)
            rows.append((subject, grade, stats))
            print(
                f"{subject}{grade}: lessons={stats['lessons']} "
                f"concepts={stats['concepts']}/{stats['source_ideas']} "
                f"facts={stats['facts']} deleted={stats['deleted']} "
                f"qa={stats['qa_pairs']} truncated={stats['truncated']} "
                f"bundle_kw={stats['bundle_enriched']}"
            )

    totals = {
        key: sum(stats[key] for _, _, stats in rows)
        for key in ("lessons", "concepts", "facts", "deleted",
                    "source_ideas", "source_questions", "qa_pairs",
                    "truncated", "bundle_enriched")
    }
    lines = [
        "# تقرير دفعة المعرفة: الابتدائي صفوف 1–5 — فصل أول 2026-2027",
        "",
        "أداة «مختبر الطالب الذكي — كويتي بوكس» فقط. لم يُلمس Space ولا موقع "
        "ولا مستودع، ولم يُنشر شيء، ولم يُستخدم أي مصدر خارج ملفاتنا.",
        "",
        "## المصدر والطريقة",
        "",
        "- المصدر لكل مادة: "
        "`~/workspace/kuwait-solved-books/memos/{subject}-{grade}-s1/data.json` "
        "(الفصول وعناوين الدروس ونقاطها والأفكار وأسئلتها وإجاباتها)، "
        "وإثراء كلمات مفتاحية فقط من `bundle.json` (`terms`) عند مطابقة "
        "اسم المصطلح لعنوان الفكرة.",
        "- كل فصل أصبح درساً (`kw-g{grade}-common-{subject}-s1-{chapter_no}`، "
        "`bookPrintedPages: []`)، وكل فكرة محوراً "
        "(`{subject}{grade}-{chapter_no}-{index}`) حقائقه من إجابات أسئلتها "
        "بعد تنظيف: حذف HTML/SVG، حذف بادئات الاختيار مثل «ب)»، حذف "
        "«صح./خطأ./صحيحة.» (المنفردة تُلغي الحقيقة، والمتبوعة بشرح يُبقى "
        "شرحها)، حذف التكرار، وقصّ الإجابة الطويلة جداً "
        f"(أكثر من {MAX_FACT_LEN} حرفاً) عند حد جملة.",
        f"- حد أدنى {MIN_FACT_LEN} أحرف للحقيقة (مستوى ابتدائي مبسط قصير)؛ "
        "الفكرة بلا حقيقة صالحة حُذفت وعُدّت أدناه وفي `knownGaps` ملفها.",
        "- `variants.report` فقرة مركبة من حقائق المحور، "
        "`variants.simplified` جملة قصيرة من أول حقيقة دون تغيير المعنى، "
        "`variants.qa` أزواج «س: … — ج: …» الأصلية بعد تنظيف HTML فقط "
        "(أُبقيت بادئات الاختيار و«صحيحة.» لأنها جزء من الإجابة في سياق "
        "سؤالها)، وبقية `variants` فارغة. كل محور `reviewStatus: draft` "
        "وكل مرجع `verified: false` مع تنبيه أن صفحات الكتاب غير مسجلة.",
        "- السكربت القابل لإعادة التشغيل: `extract-primary.py` بجانب هذا "
        "التقرير؛ يعيد توليد الملفات الأربعين وهذا التقرير ويتحقق آلياً "
        "قبل الكتابة وبعدها.",
        "",
        "## التغطية",
        "",
        "| المادة | الصف | الملف | دروس (فصول) | محاور | حقائق | محذوف |",
        "|---|---:|---|---:|---:|---:|---:|",
    ]
    for subject, grade, stats in rows:
        lines.append(
            f"| {SUBJECTS[subject]} ({subject}) | {grade} | "
            f"`{subject}{grade}-knowledge.json` | {stats['lessons']} | "
            f"{stats['concepts']} | {stats['facts']} | {stats['deleted']} |"
        )
    lines += [
        f"| **المجموع (40 مادة/صف)** | | | **{totals['lessons']}** | "
        f"**{totals['concepts']}** | **{totals['facts']}** | "
        f"**{totals['deleted']}** |",
        "",
        f"من أصل {totals['source_ideas']} فكرة و{totals['source_questions']} "
        f"سؤالاً في المصدر؛ أزواج أسئلة/أجوبة محفوظة: {totals['qa_pairs']}، "
        f"إجابات طويلة قُصّت عند حد جملة: {totals['truncated']}، "
        f"محاور أُثريت كلماتها المفتاحية من `bundle.json`: "
        f"{totals['bundle_enriched']}. لم تتعذر أي مادة: ملفات `data.json` "
        "الأربعون كلها موجودة وصالحة.",
        "",
        "## الفجوات",
        "",
        "- صفحات الكتاب المطبوعة غير مسجلة في `data.json`، فبقيت "
        "`bookPrintedPages` فارغة في كل الدروس ولم تُخمن.",
        "- الحقائق إجابات امتحانية نموذجية من مذكرتنا، لا نص كتاب حرفي؛ "
        "بعضها قصير أو جزء جملة (قوائم كلمات/أرقام) لأنه جواب سؤال اختيار "
        "أو إكمال. صالحة للتوليد كمسودة `draft`، وتحتاج مراجعة مختص/معلم "
        "ابتدائي قبل أي رفع عن `draft`.",
        "- المحذوف سببه إجابات أقصر من 6 أحرف بعد التنظيف (ناتج رقمي، "
        "كلمة مفردة، «صحيحة.» وحدها)، ويتركز في الرياضيات "
        f"({sum(s['deleted'] for sub, _, s in rows if sub == 'maths')} من "
        f"{totals['deleted']} محذوفاً) لأن إجاباتها أرقام قصيرة؛ عناوين "
        "المحذوف كاملة في `knownGaps` كل ملف. إن أُريد إنقاذها لاحقاً "
        "فمن نقاط دروس الفصل أو مصطلحات `bundle.json`، لكن ذلك يغيّر "
        "قاعدة «الحقائق من الإجابات» المعتمدة هنا.",
        "- لا ادعاء اعتماد رسمي من الوزارة في أي ملف.",
        "",
        "## عينة يدوية",
        "",
        MANUAL_SAMPLE_NOTES,
        "",
        "## التحقق الآلي",
        "",
        "- كل ملف JSON صالح (أُعيدت قراءته من القرص بعد الكتابة)، "
        "و`lessonsCount`/`conceptsCount`/`canonicalFactsCount` مطابقة "
        "للمحتوى الفعلي، والمعرفات فريدة داخل كل ملف.",
        "- لا حقائق فارغة ولا أقصر من 6 أحرف، ولا وسوم HTML/SVG في "
        "الحقائق أو التقرير أو المبسط أو أزواج الأسئلة (رموز المقارنة "
        "الرياضية `<`/`>` محفوظة كما في المصدر)، وكل محور له فقرة تقرير "
        "ومرجع `verified: false` وحالة `draft`.",
        "",
    ]
    (HERE / "batch-primary-1-5-report.md").write_text(
        "\n".join(lines), encoding="utf-8")
    print("TOTAL", totals)


if __name__ == "__main__":
    main()
