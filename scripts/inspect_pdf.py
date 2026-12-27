"""Read only. Run in an offline, disposable low-privilege environment."""
import hashlib
import json
import re
import resource
import sys
from pathlib import Path

resource.setrlimit(resource.RLIMIT_CPU, (40, 45))
resource.setrlimit(resource.RLIMIT_AS, (1024**3, 1024**3))
resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
import pymupdf as pdf

def inspect(path):
    issues = set()
    size = path.stat().st_size
    if not 0 < size <= 128 * 1024**2:
        raise ValueError('size')
    with path.open('rb') as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
        source.seek(0)
        if source.read(5) != b'%PDF-':
            raise ValueError('header')
        source.seek(max(0, size-1024))
        if b'%%EOF' not in source.read():
            issues.add("trailer")
    with pdf.open(path) as doc:
        if not doc.is_pdf or doc.needs_pass or not 0 < doc.page_count <= 2000:
            raise ValueError('unsupported')
        if doc.is_repaired:
            issues.add("repaired")
        if doc.embfile_count():
            issues.add("attachment")
        if doc.xref_length() > 150000:
            raise ValueError("too many objects")
        for n in range(1, doc.xref_length()):
            obj = doc.xref_object(n, compressed=False)
            for name in re.findall(r'/(JavaScript|JS|Launch|RichMedia|EmbeddedFiles?|OpenAction|AA|SubmitForm|ImportData|GoToR|XFA|URI|Sound|Movie|FileAttachment)\b',obj):
                issues.add(name)
        for page in doc:
            if page.rect.is_empty or page.rect.is_infinite:
                issues.add('dimensions')
            if any(link.get('kind') not in (pdf.LINK_GOTO, pdf.LINK_NONE) for link in page.get_links()):
                issues.add('external')
        for n in {0, doc.page_count//2, doc.page_count-1}:
            page = doc[n]
            scale = 300/max(1,page.rect.width,page.rect.height)
            if not page.get_pixmap(matrix=pdf.Matrix(scale,scale),annots=False).width:
                issues.add("render")
        return dict(sha256=digest,bytes=size,pages=doc.page_count,flags=sorted(issues),
                    inspection='quarantine' if issues else 'preflight_only')
if __name__ == '__main__':
    try:
        result=inspect(Path(sys.argv[1]))
    except Exception:
        result=dict(inspection='quarantine',flags=['read_error'])
    print(json.dumps(result))
