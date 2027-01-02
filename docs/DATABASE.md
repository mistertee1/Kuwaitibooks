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

يعيد 0003_evidence.sql بناء تعريف eligible فقط، ويستبعد الدليل المكوّن من مسافات أو محارف بيضاء شائعة. اختُبر الترقّي من 0002 ببيانات محلية، دون حذف سجل النسخة أو المراجعات. قيّم الفارق في الإصدارات الظاهرة قبل التنفيذ وبعده في نسخة مستقلة، ولا تملأ الحقول آلياً لإعادة الظهور. تُراجع صحة المستندات والأسماء ومطابقة الطبعة بشرياً. هذا الترحيل محلي في فرع المراجعة ولم يُطبّق على قاعدة المعاينة السحابية.

يضيف `migrations/0004_admin_lab_analytics.sql` (وقاعدة النشاط المخصصة عبر
`deploy/activity-migration-0002.sql`، والمخطط الكامل في
`deploy/activity-schema.sql`) جداول إضافية فقط: `activity_hourly` و
`lab_daily` و`lab_topic_daily` و`lab_design_daily` و`lab_quality_daily` و
`lab_settings` و`lab_knowledge_review` و`lab_ai_budget` و
`lab_metric_coverage` و`lab_event_dedupe`، إضافة إلى `control` و
`control_log` في قاعدة الإدارة إن غابا. لا تعديل لترحيلات سابقة ولا حذف
لبيانات أيام سابقة عند منتصف الليل. لا اسم طالب أو شعبة أو نص حر أو صورة
أو IP في هذه الجداول؛ مفاتيح إزالة التكرار بصمات لمعرفات عشوائية تنتهي
خلال 7 أيام وتُنظف انتهائيًا. تُختبر الترحيلات على نسخة معزولة أولًا
وتُنسخ احتياطيًا مع بقية جداول النشاط قبل أي تطبيق إنتاجي.
