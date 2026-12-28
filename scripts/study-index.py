"""Produce only subject, grade, track and section availability from local ZIPs."""
from collections import defaultdict
from pathlib import Path
import argparse
import json
import re
import zipfile


def inventory(path):
    rows = defaultdict(set)
    with zipfile.ZipFile(path) as archive:
        if sum(item.file_size for item in archive.infolist()) > 2_000_000_000:
            raise ValueError("Archive too large")
        for item in archive.infolist():
            match = re.fullmatch(
                r"kuwaiti-books-([a-z]+)-([1-9]|1[012])(-lit)?-s1-([a-z0-9-]+)\.pdf",
                item.filename,
            )
            if not match or item.flag_bits & 1 or not 0 < item.file_size <= 100_000_000:
                raise ValueError("Unexpected archive entry")
            subject, grade, literary, part = match.groups()
            grade = int(grade)
            track = "common"
            if literary:
                if grade < 11:
                    raise ValueError("Unexpected track")
                track = "literary"
            elif grade >= 11 and subject in {"maths", "biology", "physics", "chemistry", "geology"}:
                track = "science"
            key = grade, "math" if subject == "maths" else subject, track
            if part in rows[key] or not archive.read(item).startswith(b"%PDF-"):
                raise ValueError("Invalid or duplicate PDF")
            rows[key].add(part)
    if len({key[0] for key in rows}) != 1:
        raise ValueError("Supply one complete archive per grade")
    return rows


def build(paths):
    rows = {}
    for path in paths:
        batch = inventory(path)
        if rows.keys() & batch.keys():
            raise ValueError("Duplicate grade and subject")
        rows.update(batch)
    if {g for g, _, _ in rows} != set(range(1, 13)):
        raise ValueError("Missing grade")
    result = []
    for (grade, subject, track), parts in sorted(rows.items()):
        pairs = {"memo", "model-exam-1", "model-exam-2", "question-bank", "short-tests"}
        if subject == "english":
            pairs.add("language-functions")
        past = "past-exams-solved" in parts
        if past:
            pairs.add("past-exams")
        expected = {"terms", "mind-maps", "quick-revision"}
        expected.update(p + "-" + v for p in pairs for v in ("solved", "unsolved"))
        if parts != expected:
            raise ValueError("Unexpected section set, verify before updating the index")
        result.append(dict(grade=grade, subject=subject, track=track, past=past))
    print(len(result), "subject groups,", sum(map(len, rows.values())), "files")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archives", nargs=12, type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / "src/lib/study-index.json"
    data = build(args.archives)
    if args.check:
        if json.loads(output.read_text()) != data:
            raise SystemExit("Inventory changed")
    else:
        output.write_text("[\n" + ",\n".join("  " + json.dumps(d) for d in data) + "\n]\n")
