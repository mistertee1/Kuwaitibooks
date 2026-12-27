# عقد API v1
المسارات أدناه تحت /api/v1. تستخدم الأخطاء error.code وerror.requestId وترويسة X-Request-ID. لا كاش مشترك. POST يتطلب نفس الأصل وapplication/json وطولاً معلناً حتى 4096 بايت. لا يوجد رفع ملفات. لا يُعاد مفتاح التخزين العام.

| الطلب | العقد |
|---|---|
| GET /grades و/subjects | الصفوف أو مواد الإصدارات المنشورة |
| GET /books أو /search | q حتى 80 محرفاً وgrade وsemester وtrack وsubject وstage وpage عدد صحيح من 1 إلى 1000، وids حتى 100 قيمة مفصولة بفاصلة. items حتى 24 وmore وpage |
| GET /books/{id} | تفاصيل النسخة المنشورة فقط. الإصدارات غير المتاحة 404 |
| GET أو HEAD /books/{id}/preview و/download | v رقم الإصدار الاختياري. PDF inline أو attachment، نطاق مفرد 206، نطاق غير مقبول 416، ETag، If-Range، no-store. تنزيل الطالب لا يتطلب نية صالحة |
| POST /reports | id وversion وpage وreason من answer أو page أو edition أو rights أو other. نجاح 201 |
| POST /intents | id وversion وintent وهو UUID v4 يُمرر أيضاً إلى download لمنع العد المتكرر |
| POST /events | id وversion وevent من preview_started وpreview_error |
| GET /admin/overview | الدور وقائمة العمليات المخولة |
| GET /admin/analytics | from وto يومان YYYY-MM-DD بتوقيت الكويت حتى 93 يوماً مع grade وsemester وtrack وsubject. rows للحالية والسابقة وranking لأكثر 20 إصداراً فتحاً |
| GET /admin/catalog أو /reports أو /audit أو /settings تحت admin | آخر 100 صف للفهرس والبلاغات والسجل، أو الإعدادات حسب الدور |
| POST /admin/sync | dryRun افتراضياً true وcursor اختياري، scanned وignored وunknown وnext. أعد التشغيل عند الانقطاع، لا حذف تلقائي |
| POST /admin/review و/approve و/publish و/withdraw | version عدد صحيح موجب بصيغة رقم JSON مع evidence عند المراجعة. عند التعارض 409. فحص مخزن الملف عند النشر |
| POST /admin/settings | enabled للبلاغات. الإعلانات غير مفعلة |

أخطاء المدخلات 400، الدور أو الأصل 403، الطريقة 405، الحجم 413، النوع 415، الحد 429، غياب الربط المطلوب 503. لا تُعرض رسائل SQL الداخلية. عقود الجدول للنسخة الحالية، ولم يُولد مستند OpenAPI مستقل.

في بيئة الطالب التجريبية فقط، ترجع العينات kind بقيمة demo وlevel بقيمة null. بيانات المسودة أو العينة غير المطابقة لقائمة السماح لا تظهر في الفلاتر ولا في مسارات التفاصيل أو الملف. الحظر المسبق على الإدارة يعيد 403 بلا جسم مع X-Request-ID. لا تُعرض مفاتيح البحث الداخلية أو بيانات فحص التخزين في بيانات الكتاب.

لا تكرّر معاملات الفلترة. تعيد القيم المكررة 400، وكذلك الكسور والصيغة الأسّية في page. في البحث النصي تعني science مادة العلوم، ويحدد track=science المسار العلمي بما فيه المواد المشتركة. مثال البحث بالعربية «رياضيات الصف الثاني عشر الأدبي». تخضع المفضلة ونتائج البحث لنفس قواعد العرض والسحب.
