"""Compile reading material from a separate checkout. Does not change source review states."""
import pathlib as P, re, json, sys, collections
here=P.Path(__file__).parent
read=lambda p:json.loads(P.Path(p).read_text())
folder=P.Path(sys.argv[1])
focus=read(here/'focus.json')
index=read('student-lab/web/directory.json')
extra=read(here/'examples.json')
bank=[]
def clean(s):
 s=re.sub(r'\s+',' ',s).strip().replace('؛.','.').replace('؟.','؟')
 s=re.sub(r'^([أبجدa-d١-٩1-9][.)ـ-] |الإجابة الصحيحة[: ]+|الإجابة \(.\): )','',s)
 s=s.replace('..','.').strip(' .،؛')
 return s
def end(s):return s if s.endswith(('؟','?','!','﴾','.')) else s+'.'
def safe(s):
 return s and not re.search(r'workspace|\.pdf|https?://|\.json|@|\.{2}|_{2}|…|\x00|[<>]script|اعتُمد|ورقة الإجابة|نص السؤال|إجابة الطالب|تُقبل|يقبل أي|تقبل أي|تقدير المعلم|أية إجابة|كل ما سبق|جميع ما سبق|\( \)|[✗✓✔✘]|حسب الرسم|الصورة المرفقة|الإجابات بالترتيب|إجابات أخرى|معل[ّ]?ق بالكامل|\[أضف',s,re.I)
def question(pair):
 if isinstance(pair,dict):return pair.get('q',''),pair.get('a','')
 a=re.split(r'\s*—\s*ج:\s*',pair.removeprefix('س: '),1)
 return a if len(a)==2 else ('','')
def prepare(c,en,typ,grade):
 if c["id"] in extra:return extra[c["id"]]
 out=[]
 def push(s):
  s=clean(s).rstrip(': ')
  s=re.sub(r'\s+([،.؟!:])',r'\1',s)
  s=s.replace('هو هو ','هو ').replace('الديانةاليهودية','الديانة اليهودية').replace('الديانةالنصرانية','الديانة النصرانية')
  if typ=='arabic' and grade==1 and s=='ركّب الكلمات واقرأها: أَ + ب = أب بَ + طَّة = بطة':
   s='أَقرأ أَ ثم ب فأقول «أَب». وأقرأ بَ ثم طَّة فأقول «بَطَّة»'
  if typ=='maths' and grade==12:
   for old,new in [('إحنا ما نعوّض بعدد، إحنا ندرس','ندرس'),('لما ','عندما '),('اللي نهتم فيها','التي ندرسها'),('يروح للصفر','يقترب من الصفر'),('دايماً','دائمًا'),('مو إن','ولا تعني أن'),('مو شرط','لا يُشترط أن'),('اللي','الذي'),('عشان','لكي'),('ما نقدر','لا نستطيع'),('راح ','سوف '),('تطلع','تكون'),('نبي','نريد'),('هذي','هذه'),('هني','هنا'),('شنو','ما'),('مو موجودة','غير موجودة'),('بدال','بدل'),('يصير','يصبح')]:
    s=s.replace(old,new)
  if not s:return
  s=re.sub(r'^(?:Add a question tag: |Complete the following: |Read and answer: |Correct the verb: )','',s).replace('? ?','?').replace(' ؟','؟')
  s=s.replace(' و ',' و') if not en else s
  if re.search(r'^(?:العبارتان|العبارة الأولى|في السؤال|الخيارات)|\bundefined\b|\bNaN\b',s):return
  s=re.sub(r'\s*\((?:نموذج|يكتفى|يُكتفى|مثال لإجابة|إجابة مقترحة|Model answer|Any suitable|Write your own)[^()]*\)','',s)
  if not safe(s) or len(s)<8 or len(s)>420 or (en and re.search('[ء-ي]',s)):return
  if re.search(r'100 مليار خلية|900 مليار|شق خلفي عميق|\bشنو\b|\bوايد\b|الزوائد الشجرية هي القسم الأكبر|تبعاً لرأي|جرعة|تناول الدواء|\bحبة دواء|\bmg\b|بديل الدواء|إلى آخر الآية|قال تعالى.*إلى قوله',s):return
  if s.count('﴿')!=s.count('﴾'):return
  if any(s in prev or prev.strip('.') in s for prev in out):return
  out.append(end(s))
 v=c['variants']
 if typ=='biology' and grade==12 and c['id'].startswith('bio12-1-3-'):
  treatments=[
  ['تُحيط الجمجمة بالدماغ وتحمي الفقرات الحبل الشوكي. وتغلفهما ثلاثة أغشية تسمى السحايا، مرتبة من الخارج إلى الداخل: الأم الجافية ثم العنكبوتية ثم الحنون.','يحتوي الحيز بين الأم العنكبوتية والأم الحنون على سائل دماغي شوكي يخفف أثر الصدمات. وتلتصق الأم الحنون بسطح النسيج العصبي وتتبع ثنياته.','تتوزع الحماية على طبقات مختلفة، فيقاوم العظم الضغط الخارجي وتحيط الأغشية بالأنسجة الرقيقة، بينما يسهم السائل في امتصاص الصدمات.'],
  ['ينقل الحبل الشوكي الإشارات الحسية إلى الدماغ والأوامر الحركية منه. كما ينظّم بعض الأفعال المنعكسة بسرعة، مثل سحب اليد من جسم ساخن.','تظهر المادة الرمادية في وسط المقطع العرضي للحبل الشوكي على شكل فراشة، وتحيط بها المادة البيضاء التي تضم مسارات عصبية صاعدة وهابطة.','في منعكس سحب اليد ينقل عصبون حسي الرسالة إلى الحبل الشوكي. وتنقل عصبونات رابطة الإشارة إلى عصبونات حركية تنبّه العضلات، فتتحرك اليد بعيدًا عن المؤثر.'],
  ['يتكون الدماغ من المخ والمخيخ وجذع الدماغ. وتضم القشرة المخية مادة رمادية غنية بأجسام الخلايا العصبية، وتحتها مادة بيضاء تضم أليافًا تصل بين مناطق مختلفة.','يختلف توزيع المادتين في الحبل الشوكي عن توزيعهما في قشرة المخ. ففي الحبل الشوكي تقع المادة الرمادية في المركز وتحف بها المادة البيضاء.','تضم المادة البيضاء محاور عصبية كثيرة يغلفها الميلين، فتبدو فاتحة اللون. وتحتوي المادة الرمادية على أجسام الخلايا وتفرعاتها ومناطق اتصالها.'],
  ['ينظّم جذع الدماغ وظائف حيوية كالتنفس ونبض القلب. ويقارن المخيخ بين الحركة المقصودة والمعلومات الواردة من الجسم ليحافظ على التوازن ودقة الحركة.','يوجه المهاد معظم الرسائل الحسية إلى مناطقها في القشرة المخية، ويسهم تحت المهاد في تنظيم حرارة الجسم والشعور بالجوع والعطش.','عند المشي على سطح غير مستوٍ تتغير وضعية القدمين باستمرار. ويعين المخيخ على ضبط انقباضات العضلات وفق التغذية الراجعة فيحافظ الجسم على اتزانه.'],
  ['يربط الجسم الثفني بين نصفي المخ. وتختص مناطق من القشرة بمعالجة الإحساس والرؤية والسمع، وتشارك مناطق أخرى في التخطيط للحركة وتنفيذها.','تزيد تلافيف القشرة المخية مساحتها داخل الجمجمة. وتساعد الأخاديد على تمييز الفصوص الجبهي والجداري والصدغي والقفوي.','تُعالَج المعلومات البصرية في الفص القفوي، وتشارك مناطق من الفص الجبهي في اختيار الحركة. ويتطلب توجيه اليد نحو هدف مرئي تعاون هذه المناطق.']]
  return treatments[int(c['id'][-1])-1]
 for pair in v['qa']:
  q,a=question(pair)
  q=re.sub(r'\s+',' ',q).strip(); a=clean(a)
  if not q or not a:continue
  fill=re.split(r'\.{2,}|_{2,}|…+',q)
  if len(fill)>1:
   ans=re.split(r'\s*[,،؛]\s*|\s+—\s+',a)
   if not ('—' in a and len(fill)>2) and not any(' — ' in x or '،' in x for x in ans) and len(ans)==len(fill)-1 and all(len(x)<58 for x in ans):
    s=re.sub(r'^.*?(?:أكمل[^:]*:|اختر[^:]*:|Fill[^:]*:|Complete[^:]*:|Choose[^:]*:)\s*','',fill[0],flags=re.I)
    for x,y in zip(ans,fill[1:]):s=s.rstrip()+' '+x+' '+y.lstrip()
    s=re.split(r'\s+[a-dأبجد]\)|\s+\([^()]*[—/][^()]*\)',s)[0]
    if not re.search(r'اختر|ضع |[✓✗]|أكمل|رتب |صح أم|fill in|choose|^صل |\(أ\)|^اكتب|^سمّع|^اذكر|^من قوله|^قال الله|^Read |^Write ',s,re.I) and len(s)>len(a)+5:push(s)
  elif re.match(r'^(اكتب (?:المصطلح|المفهوم|الاسم)|ما المصطلح|سمّ المصطلح|المصطلح العلمي)',q) and ':' in q and len(a)<60:
   push(a+' — '+q.split(':',1)[1].strip(' .؟'))
  elif re.match(r'^(لماذا|كيف |ما |هل |متى |What |How |Why |When |Where |Which )',q) and len(q)<125 and safe(q) and len(a)>4 and not re.search(r'النص|السابق|القطعة|الشكل|الآية التالية|الجدول|passage|story|following|\.\.\.',q):
   push(q.rstrip(' .؟?')+('? ' if en else '؟ ')+a)
  elif re.search(r'اختر|Choose',q,re.I) and re.search(r'\s+[a-dأبجد]\)',q):
   stmt=re.split(r'\s+[a-dأبجد]\)',q)[0].split(':',1)[-1].strip(' :')
   if len(stmt)>9 and not re.search('التالي|الآتية|يلي|واحدة|الصحيح|Choose|following|اختر|فيما|عدا|جميع|الآتي',stmt):push(stmt+' — '+a)
  elif typ=='maths' and len(a)<75 and len(q)<86 and not re.search('أكمل|✓|✗|اختر|صل |التالي|السابق|الشكل|كما في',q):
   push('مثال محلول — '+q.strip(' .')+' ← '+a)
  elif len(a)>32 and not re.search('^[أبجد] |^الأول|^الأولى|^صح|^خطأ|^نعم|^لا،|^إجابة|^الإجابة',a):
   push(a)
 for s in c['canonicalFacts']:
  if re.search(r'^الإجابة|^الأول[ى:]|^عبارة|^صح[. ،]|^نعم[. ،]|^خطأ[. ،]|^لا[.،]|^جميع ما|^الترتيب|^غير صحيح|^\d+\)',s):continue
  if not v['qa'] or len(s)>32 or (not out and len(s)>14):push(s)
 if not v['qa']:
  for x in v['examples']: 
   if len(x)<220 and not re.search('شوف|خلنا|خلّ|إثرائ|السكريبت|معلّق|تقدر|احسب|راجع|الاختبار',x):push(x)
 if out:
  best=[s for s in out if not re.search(r"^([أبجد]\)|اذكر|أوجد|أكمل|كيف أ|اكتب|اختر|ضع |رتّب|صنّف|حدد|سجّل|سمّع|اقرأ|علّل)|اكتب عن|العناصر التالية|الإجابة الصحيحة|الحل الصحيح|يُكتفى|نموذج إجابة|^حسب |^الصواب|^الصحيح:|^التصويب|^خطأ|^صح[، .]|^في النص السابق|^الجواب|^The correct answer|^Choose|^Fill in|^Read and|^Complete|^Listen|^True|^False|^Write |^Tick |^Correct |^Yes,|^No,|^في الشكل|^يقبل|^يُقبل|^في الرسم|^السؤال|^من الرسم|^الشكل|^الجدول|^في الجدول|^الأولى|^الأول:|^الثاني:|^بسبب|^لأن|^أنّ|^أيّ|^۝|^تقبل|يشترط أن|^ما .*؟\.$",s)]
  if best:out=best
 if not out:
  words=[clean(f) for f in c['canonicalFacts'] if safe(f) and len(f)<86 and not re.match('^(صح|خطأ|نعم|لا|الأول|الإجابة|جميع ما سبق)$',clean(f))]
  if words and not re.fullmatch(r'[\s١-٩٠0-9،.ـ/–—\-]+',' '.join(words)):push(('Examples from the lesson include ' if en else 'من أمثلة الدرس ')+(' and ' if en else '، و').join(words[:3]))
 return out[:5]
for s in index:
 typ=s['id'];grade=s['grade'];key=typ+str(grade)
 d=read(folder/(key+'-knowledge.json'))
 assert d['semester']==1 and d['grade']==grade and d['subject']==typ and len(d['lessons'])==len(s['topics'])
 for i,(l,t) in enumerate(zip(d['lessons'],s['topics'])):
  assert l['title'].endswith(t[0]) and len(l['concepts'])==len(t[2])
  xs=[]
  for c,(name,held) in zip(l['concepts'],t[2]):
   assert c['references']
   xs.append([] if held else prepare(c,typ=='english',typ,grade))
  if key=="physics11" and i==0:assert len(xs)==10
  bank.append([key,t[0],focus[key][i] if key in focus else None,xs])
print('missing',sum(not x for a,b,f,z in bank for x in z),'held',sum(h for s in index for t in s['topics'] for a,h in t[2]))
out=P.Path("student-lab/web/readings")
out.mkdir(exist_ok=True)
for grade in range(1,13):
 entries=[x for x in bank if re.search(r"\d+$",x[0]).group()==str(grade)]
 (out/(str(grade)+".json")).write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+"\n")
