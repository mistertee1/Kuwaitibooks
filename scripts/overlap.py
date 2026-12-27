"""Triage only. Compare answer spans to the embedded background, without rewriting PDFs."""
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
import hashlib
import json
import re
from pathlib import Path
import resource
import pymupdf as pdf
from PIL import Image

def measure(path):
    resource.setrlimit(resource.RLIMIT_AS,(1024**3,1024**3))
    sha=hashlib.sha256(path.read_bytes()).hexdigest()
    scan=Path('.private/inspection',sha+'.json')
    out=Path('.private/overlap',sha+'.json')
    if out.exists() or not scan.exists() or json.loads(scan.read_text())['inspection']!='preflight_only':
        return
    hits=[]
    tested=unmeasured=0
    with pdf.open(path) as doc:
        for page in doc:
            spans=[s['bbox'] for b in page.get_text('dict',flags=pdf.TEXTFLAGS_TEXT)['blocks']
                   for line in b.get('lines',[]) for s in line['spans']
                   if s['color']==0x07823a and s['bbox'][2]-s['bbox'][0]>18]
            if not spans:
                continue
            names=re.findall(rb'/([\w.-]+)\s+Do\b',page.read_contents())
            info=page.get_image_info()
            if len(names)!=1 or len(info)!=1:
                unmeasured+=1
                continue
            ids={im[7]:im[0] for im in page.get_images()}
            xref=ids.get(names[0].decode('ascii'))
            if not xref:
                unmeasured+=1
                continue
            jpeg=doc.extract_image(xref)
            if not jpeg or jpeg['width']*jpeg['height']>20000000:
                unmeasured+=1
                continue
            with Image.open(BytesIO(jpeg['image'])) as image:
                image.draft('L',(image.width//2,image.height//2))
                grey=image if image.mode=='L' else image.convert('L')
                a,b,c,d=info[0]['bbox']
                dx,dy=grey.width/(c-a),grey.height/(d-b)
                score=0
                for x,y,r,s in spans:
                    left,top=max(0,round((x-a)*dx)),max(0,round((y+.27*(s-y)-b)*dy))
                    right,bottom=min(grey.width,round((r-a)*dx)),min(grey.height,round((s-.23*(s-y)-b)*dy))
                    if right<=left or bottom<=top:
                        continue
                    # Count dark background pixels in the middle of each answer line.
                    histogram=grey.crop((left,top,right,bottom)).histogram()
                    ink=sum(histogram[:100])
                    if ink>=20:
                        score=max(score,ink/((right-left)*(bottom-top)))
                if score>=.035:
                    hits.append([page.number+1,round(score,4)])
                tested+=1
    out.write_text(json.dumps(dict(tested=tested,unmeasured=unmeasured,candidates=hits)))

if __name__=='__main__':
    Path('.private/overlap').mkdir(exist_ok=True)
    with ProcessPoolExecutor(max_workers=4) as pool:
        list(pool.map(measure,sorted(Path('.private/originals').glob('*.pdf'))))
    print('Screened files',len(list(Path('.private/overlap').glob('*.json'))))
