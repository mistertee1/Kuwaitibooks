#!/usr/bin/env python3
"""validate_exports.py — فحص مخرجات مختبر الطالب الذكي (PDF / DOCX).

Stdlib only. PDF text/page checks use pdfinfo/pdftotext/pdffonts when present
(poppler), with a best-effort pure-Python fallback.

Usage:
  python3 validate_exports.py FILE [FILE ...]
      [--expect-pages N] [--expect-lang ar|en] [--min-chars N]
      [--require-image] [--json]

Exit codes: 0 = all PASS (warnings allowed), 1 = at least one FAIL, 2 = usage.
"""
import argparse, collections, json, os, re, shutil, subprocess, sys, zipfile
import xml.etree.ElementTree as ET
import zlib

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
PR = "{http://schemas.openxmlformats.org/package/2006/relationships}"


class Report:
    def __init__(self, path):
        self.path = path
        self.checks = []  # (status, name, detail)
        self.metrics = {}

    def add(self, status, name, detail=""):
        self.checks.append((status, name, detail))

    def ok(self, name, detail=""): self.add("PASS", name, detail)
    def warn(self, name, detail=""): self.add("WARN", name, detail)
    def fail(self, name, detail=""): self.add("FAIL", name, detail)

    @property
    def failed(self):
        return any(s == "FAIL" for s, _, _ in self.checks)

    def render(self):
        lines = [f"== {self.path}"]
        for status, name, detail in self.checks:
            lines.append(f"[{status}] {name}" + (f" — {detail}" if detail else ""))
        if self.metrics:
            lines.append("metrics: " + json.dumps(self.metrics, ensure_ascii=False))
        lines.append("RESULT: " + ("FAIL" if self.failed else "PASS"))
        return "\n".join(lines)


def script_counts(text):
    arabic = sum(1 for c in text if "\u0600" <= c <= "\u06ff")
    latin = sum(1 for c in text if c.isascii() and c.isalpha())
    digits = sum(1 for c in text if c.isdigit())
    return arabic, latin, digits


def check_language(rep, text, expect_lang, min_chars):
    arabic, latin, digits = script_counts(text)
    rep.metrics.update(chars=len(text), words=len(text.split()),
                       arabic_chars=arabic, latin_chars=latin, digit_chars=digits)
    if len(text.strip()) >= min_chars:
        rep.ok("extractable-text", f"{len(text.strip())} chars >= {min_chars}")
    else:
        rep.fail("extractable-text", f"only {len(text.strip())} chars (< {min_chars}); "
                                     "scanned/image-only or broken text layer")
    if "\ufffd" in text:
        rep.warn("replacement-chars", f"{text.count(chr(0xfffd))} U+FFFD in extracted text")
    if expect_lang == "ar":
        if arabic > latin and arabic > 0:
            rep.ok("language-ar", f"arabic={arabic} latin={latin}")
        else:
            rep.fail("language-ar", f"arabic={arabic} latin={latin}")
    elif expect_lang == "en":
        if latin > arabic and latin > 0:
            rep.ok("language-en", f"latin={latin} arabic={arabic}")
        else:
            rep.fail("language-en", f"latin={latin} arabic={arabic}")


# ---------------- PDF ----------------

def pdf_fallback(data):
    """Best-effort: page count + text from FlateDecode streams (Tj/TJ)."""
    pages = len(re.findall(rb"/Type\s*/Page(?![s\w])", data))
    texts = []
    for m in re.finditer(rb"stream\r?\n(.*?)endstream", data, re.S):
        raw = m.group(1)
        try:
            raw = zlib.decompress(raw)
        except Exception:
            continue
        for s in re.findall(rb"\((?:\\.|[^()\\])*\)\s*Tj", raw):
            texts.append(s[1:s.rindex(b")")])
        for arr in re.findall(rb"\[(.*?)\]\s*TJ", raw, re.S):
            texts.extend(re.findall(rb"\((?:\\.|[^()\\])*\)", arr))
    text = b" ".join(t.strip(b"()") for t in texts).decode("utf-8", "replace")
    return pages, text


def validate_pdf(path, args):
    rep = Report(path)
    data = open(path, "rb").read()
    rep.metrics["size_bytes"] = len(data)
    if data.startswith(b"%PDF-"):
        rep.ok("pdf-header", data[:8].decode("latin1"))
    else:
        rep.fail("pdf-header", "missing %PDF- signature (HTML renamed to .pdf?)")
        return rep
    if b"%%EOF" not in data[-2048:]:
        rep.warn("pdf-eof", "%%EOF not found in last 2KB (truncated?)")
    if len(data) < 1024:
        rep.warn("pdf-size", f"suspiciously small: {len(data)} bytes")

    pages, page_size, text, fonts = None, None, None, None
    if shutil.which("pdfinfo"):
        out = subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout
        m = re.search(r"^Pages:\s+(\d+)", out, re.M)
        pages = int(m.group(1)) if m else None
        m = re.search(r"^Page size:\s+(.+)$", out, re.M)
        page_size = m.group(1).strip() if m else None
        if re.search(r"^Encrypted:\s+yes", out, re.M):
            rep.warn("pdf-encrypted", "encrypted PDF may block student printing/copying")
    if shutil.which("pdftotext"):
        text = subprocess.run(["pdftotext", path, "-"], capture_output=True,
                              text=True).stdout
    if shutil.which("pdffonts"):
        out = subprocess.run(["pdffonts", path], capture_output=True, text=True).stdout
        fonts = [ln.split()[0] for ln in out.splitlines()[2:] if ln.strip()]
        unembedded = [ln for ln in out.splitlines()[2:]
                      if ln.strip() and " no " in ln]
        if unembedded:
            rep.warn("fonts-embedded", f"{len(unembedded)} font(s) not embedded: "
                                       + ", ".join(ln.split()[0] for ln in unembedded))
        elif fonts:
            rep.ok("fonts-embedded", ", ".join(fonts))
    if pages is None or text is None:
        fb_pages, fb_text = pdf_fallback(data)
        pages = pages if pages is not None else (fb_pages or None)
        text = text if text is not None else fb_text
        rep.warn("pdf-tools", "poppler missing; used fallback parser (approximate)")

    rep.metrics["pages"] = pages
    if page_size:
        rep.metrics["page_size"] = page_size
        rep.ok("page-size", page_size + (" (A4)" if "A4" in page_size else ""))
        if "A4" not in page_size:
            rep.warn("page-size-a4", "expected A4 595x842pt for student lab exports")
    if pages:
        rep.ok("page-count", str(pages))
    else:
        rep.fail("page-count", "could not determine page count")
    if args.expect_pages is not None:
        if pages == args.expect_pages:
            rep.ok("expect-pages", f"{pages} == {args.expect_pages} (content+cover)")
        else:
            rep.fail("expect-pages", f"{pages} != {args.expect_pages} (content+cover)")
    if text is not None:
        per_page = [p.strip() for p in text.split("\f")]
        blank = [i + 1 for i, p in enumerate(per_page[:pages or len(per_page)])
                 if len(p) < 20]
        if blank:
            rep.warn("blank-pages", f"pages with <20 chars text: {blank} "
                                    "(cover/references may legitimately be sparse)")
        else:
            rep.ok("blank-pages", "no near-empty pages")
        check_language(rep, text, args.expect_lang, args.min_chars)
    if args.require_image:
        n = len(re.findall(rb"/Subtype\s*/Image", data))
        rep.metrics["image_xobjects"] = n
        (rep.ok if n else rep.fail)("require-image", f"{n} image XObject(s)")
    return rep


# ---------------- DOCX ----------------

def validate_docx(path, args):
    rep = Report(path)
    rep.metrics["size_bytes"] = os.path.getsize(path)
    if not zipfile.is_zipfile(path):
        rep.fail("docx-zip", "not a ZIP/OOXML package (HTML renamed to .docx?)")
        return rep
    with zipfile.ZipFile(path) as z:
        bad = z.testzip()
        names = z.namelist()
        rep.metrics["zip_entries"] = len(names)
        if bad:
            rep.fail("docx-zip-crc", f"corrupt entry: {bad}")
        else:
            rep.ok("docx-zip", f"{len(names)} entries, CRC ok")
        for part in ("[Content_Types].xml", "_rels/.rels", "word/document.xml"):
            if part in names:
                rep.ok(f"part:{part}")
            else:
                rep.fail(f"part:{part}", "required OOXML part missing")
        if "word/vbaProject.bin" in names:
            rep.fail("macros", "vbaProject.bin present — macros forbidden in exports")
        if any(n.startswith("word/embeddings/") for n in names):
            rep.warn("embeddings", "embedded OLE objects present")
        if "word/document.xml" not in names:
            return rep
        try:
            doc = ET.fromstring(z.read("word/document.xml"))
            rep.ok("document-xml", "well-formed XML")
        except ET.ParseError as e:
            rep.fail("document-xml", str(e))
            return rep

        paras = list(doc.iter(W + "p"))
        texts = ["".join(t.text or "" for t in p.iter(W + "t")) for p in paras]
        text = "\n".join(texts)
        bidi = sum(1 for p in paras
                   if p.find(f"{W}pPr/{W}bidi") is not None)
        rtl_runs = sum(1 for r in doc.iter(W + "r")
                       if r.find(f"{W}rPr/{W}rtl") is not None)
        tables = len(list(doc.iter(W + "tbl")))
        page_breaks = sum(1 for b in doc.iter(W + "br")
                          if b.get(W + "type") == "page")
        pbb = sum(1 for p in paras
                  if p.find(f"{W}pPr/{W}pageBreakBefore") is not None)
        fonts, sizes, cs_fonts = collections.Counter(), collections.Counter(), 0
        for rf in doc.iter(W + "rFonts"):
            for k, v in rf.attrib.items():
                fonts[f"{k.split('}')[-1]}={v}"] += 1
                if k.endswith("}cs"):
                    cs_fonts += 1
        for sz in doc.iter(W + "sz"):
            if sz.get(W + "val"):
                sizes[int(sz.get(W + "val")) / 2] += 1
        sections = []
        for sp in doc.iter(W + "sectPr"):
            pg, mar = sp.find(W + "pgSz"), sp.find(W + "pgMar")
            sections.append({
                "page_mm": [round(int(pg.get(W + k)) * 25.4 / 1440, 1)
                            for k in ("w", "h")] if pg is not None else None,
                "margins_mm": {k: round(int(mar.get(W + k)) * 25.4 / 1440, 1)
                               for k in ("top", "right", "bottom", "left")}
                if mar is not None else None})
        media = [n for n in names if n.startswith("word/media/")]
        # relationship targets must exist; external image links are a defect
        ext_images, missing = [], []
        if "word/_rels/document.xml.rels" in names:
            rels = ET.fromstring(z.read("word/_rels/document.xml.rels"))
            for rel in rels.iter(PR + "Relationship"):
                target, mode, typ = (rel.get("Target", ""),
                                     rel.get("TargetMode", ""),
                                     rel.get("Type", ""))
                if mode == "External" and typ.endswith("/image"):
                    ext_images.append(target)
                elif mode != "External" and target and not target.startswith("#"):
                    part = os.path.normpath(os.path.join("word", target))
                    if part not in names:
                        missing.append(part)
        rep.metrics.update(paragraphs=len(paras),
                           nonempty_paragraphs=sum(1 for t in texts if t.strip()),
                           bidi_paragraphs=bidi, rtl_runs=rtl_runs,
                           tables=tables, page_breaks=page_breaks,
                           page_break_before=pbb,
                           intended_page_segments=page_breaks + pbb + 1,
                           media_files=media, sections=sections,
                           fonts=dict(fonts.most_common(8)),
                           sizes_pt=dict(sorted(sizes.items())))
        rep.ok("paragraphs", f"{len(paras)} total, "
                             f"{rep.metrics['nonempty_paragraphs']} non-empty, "
                             f"{tables} table(s)")
        if sections and sections[0]["page_mm"] == [210.0, 297.0]:
            rep.ok("page-a4", f"{sections[0]['page_mm']}mm margins="
                              f"{sections[0]['margins_mm']}")
        else:
            rep.warn("page-a4", f"sections={sections}")
        if args.expect_pages is not None:
            seg = rep.metrics["intended_page_segments"]
            rep.warn("expect-pages-docx",
                     f"intended segments={seg} vs expected {args.expect_pages}; "
                     "DOCX pagination is renderer-dependent — PDF is the "
                     "page-count reference")
        arabic, latin, _ = script_counts(text)
        if args.expect_lang == "ar" or (args.expect_lang is None and arabic > latin):
            ratio = bidi / max(1, len(paras))
            if ratio >= 0.8:
                rep.ok("rtl-bidi", f"{bidi}/{len(paras)} paragraphs bidi, "
                                   f"{rtl_runs} rtl runs")
            else:
                rep.fail("rtl-bidi", f"only {bidi}/{len(paras)} paragraphs "
                                     "carry w:bidi — Arabic will render "
                                     "LTR/reversed in Word")
            if cs_fonts == 0 and arabic > 0:
                rep.warn("cs-font", "no w:cs complex-script font set; Word "
                                    "falls back for Arabic glyphs")
        if media:
            rep.ok("embedded-images", f"{len(media)}: {', '.join(media)}")
        elif args.require_image:
            rep.fail("require-image", "no word/media/* — student lab requires "
                                      "a relevant illustration per document")
        else:
            rep.warn("embedded-images", "no embedded images")
        if ext_images:
            rep.fail("external-images", f"linked, not embedded: {ext_images}")
        if missing:
            rep.fail("rel-targets", f"missing parts: {missing}")
        else:
            rep.ok("rel-targets", "all internal relationship targets exist")
        check_language(rep, text, args.expect_lang, args.min_chars)
    return rep


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("files", nargs="+")
    ap.add_argument("--expect-pages", type=int, default=None,
                    help="expected PDF pages = content pages + cover")
    ap.add_argument("--expect-lang", choices=["ar", "en"], default=None)
    ap.add_argument("--min-chars", type=int, default=200)
    ap.add_argument("--require-image", action="store_true")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    reports = []
    for path in args.files:
        if not os.path.isfile(path):
            rep = Report(path); rep.fail("exists", "file not found")
        elif path.lower().endswith(".pdf"):
            rep = validate_pdf(path, args)
        elif path.lower().endswith(".docx"):
            rep = validate_docx(path, args)
        else:
            rep = Report(path)
            rep.fail("extension", "only .pdf / .docx are supported")
        reports.append(rep)
    if args.json:
        print(json.dumps([{"file": r.path, "failed": r.failed,
                           "checks": r.checks, "metrics": r.metrics}
                          for r in reports], ensure_ascii=False, indent=2))
    else:
        print("\n\n".join(r.render() for r in reports))
    return 1 if any(r.failed for r in reports) else 0


if __name__ == "__main__":
    sys.exit(main())
