# قاعدة D1
تبدأ البيئة الفارغة عبر migrations/0001_catalog.sql. لا تُعدّل ترحيلاً سبق تطبيقه. نفّذ التالي على نسخة مستعادة وافحص بيانات النسخة السابقة قبل اعتماد أي ترحيل إضافي.

| السجلات | التزام الكتابة |
|---|---|
| years وstages وgrades وsubjects وcurriculum | عام وصف وفصل ومسار ومادة فريدة. common تخدم المسارين، حتى العاشر common فقط |
| sources وbooks | رابط مكتبة الوزارة مع فحص موثق. معرف ثابت بصيغة g12-s1-science-physics-student-e1، وعند تعدد الأعوام يضاف العام إلى المعرف. search_key مُطبّع مع المرادفات عبر normalize |
| inventory | كل مفتاح وETag وحجم صف مستقل. لا تعديل للمفتاح في مكانه. الحالة pending أو quarantined أو conflict أو clean. التطابق البايتاتي يتطلب SHA-256 |
| versions وreviews وtasks | أصل ثابت لكل نسخة. بدء draft ثم reviewing ثم approved ثم published ثم withdrawn ثم archived. مهمّة مفتوحة تستبعد النسخة. تكرار هوية المراجع ممنوع |
| eligible وlive | المصدر المفحوص والموافقة على الحقوق والطبعة والمعاينة والفحص واثنان من المراجعين شروط، وlive يشترط النشر. فهرس جزئي يمنع إصدارين منشورين |
| admins وaudit وsettings | صلاحية مبنية على sub وتفعيل الدور. سجل القرارات بلا رموز دخول. إعداد البلاغات فقط في الواجهة الحالية |
| sync_runs وreports وintents وmetrics | موضع استمرار الحصر والعدد والبلاغات ونية التنزيل والمجاميع الزمنية |

استعلامات تحقق على بيئة الاختبار المعزولة

```sql
SELECT state,count(*) FROM inventory GROUP BY state;
SELECT sha256,count(*) FROM inventory WHERE sha256 IS NOT NULL GROUP BY sha256 HAVING count(*) > 1;
SELECT grade,semester,track,count(*) FROM live GROUP BY grade,semester,track;
SELECT v.id FROM versions v LEFT JOIN live l ON l.version=v.id WHERE v.state='published' AND l.version IS NULL;
```

لا يؤدي الحصر إلى إنشاء كتب أو موافقات. ربط وصف الكتاب بالنسخة وفحص الأدلة وسجل إدارة المستخدمين ما زال يتطلب إجراءً إدارياً منفصلاً. لا تستورد لقطات Drive في live.

يضيف 0002_content_holds.sql جدول بصمات موقوفة وأرقام صفحات PDF. يحجر السجلات المطابقة ويمنع إعادة إدخالها أو تغيير حالتها إلى clean حتى لو تغير المفتاح. تحقق بعد الاستعادة من عدم وجود بصمة موقوفة في live. تتطلب التصحيحات ملفاً جديداً وبصمة جديدة ومراجعة مستقلة. لا تستخدم نسخة قاعدة العرض العام للعينات كأساس لقاعدة الكتب الحقيقية.
