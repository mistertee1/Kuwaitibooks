"""Compare a local Grade 12 ZIP with a prior private snapshot. No extraction or network."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import zipfile


def snapshot(path):
    result = {}
    with path.open("rb") as stream:
        archive = hashlib.file_digest(stream, "sha256").hexdigest()
        stream.seek(0)
        with zipfile.ZipFile(stream) as z:
            if sum(i.file_size for i in z.infolist()) > 2_000_000_000:
                raise ValueError("Review decompression budget before reading this pack")
            for item in z.infolist():
                if item.is_dir():
                    continue
                name = item.filename
                if (PurePosixPath(name).is_absolute() or ".." in name.split("/")
                        or "\\" in name or name in result or item.flag_bits & 1):
                    raise ValueError("Unexpected or duplicate archive path")
                with z.open(item) as f:
                    result[name] = hashlib.file_digest(f, "sha256").hexdigest()
    return {"archive": archive, "files": result}


def changes(before, after):
    old, new = before["files"], after["files"]
    return {
        "added": sorted(new.keys() - old.keys()),
        "removed": sorted(old.keys() - new.keys()),
        "modified": sorted(k for k in old.keys() & new.keys() if old[k] != new[k]),
        "unchanged": sum(old[k] == new[k] for k in old.keys() & new.keys()),
        "same_archive": before["archive"] == after["archive"],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--previous", type=Path)
    parser.add_argument("--save", action="store_true", help="Create a private, versioned snapshot")
    args = parser.parse_args()
    current = snapshot(args.archive)
    print("files", len(current["files"]))
    if args.previous:
        diff = changes(json.loads(args.previous.read_text(encoding="utf-8")), current)
        print({k: len(v) if isinstance(v, list) else v for k, v in diff.items()})
    if args.save:
        private = Path(__file__).resolve().parents[1] / ".private"
        private.mkdir(mode=0o700, exist_ok=True)
        output = private / ("pack-" + current["archive"][:16] + ".json")
        record = {**current, **({"changes": diff} if args.previous else {})}
        with output.open("x", encoding="utf-8") as f:
            json.dump(record, f, ensure_ascii=False, sort_keys=True, indent=2)
