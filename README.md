# كويتي بوكس

[معاينات الهوية والواجهة](docs/review/README.md) · [التقدم](docs/PROGRESS.md) · [بوابات الإطلاق](docs/LAUNCH-CHECKLIST.md)

مكتبة مستقلة لطلاب الكويت. هذه نسخة تطوير RTL. لا استضافة إنتاجية مهيأة في هذا الفرع. الصفحة الأحادية القديمة محفوظة في index.html خارج مخرجات Astro، ووثيقة PLAN.md مرجع تاريخي فقط.

## تشغيل محلي

استخدم Node 24 وnpm من جذر المستودع. لا تحتاج إلى مفاتيح حسابات أو ملفات كتب.

```sh
npm ci --ignore-scripts
npx --no-install wrangler d1 migrations apply DB --local
npm run dev
```

الكتالوج المحلي الفارغ مقصود. اختبارات التكامل تُنشئ كتاباً مؤقتاً من ثلاث صفحات ومفاتيح توقيع تجريبية. لا تنقل بياناتها أو خادم الاختبار إلى أي نشر. مسارات الإدارة ترفض الدخول حتى تهيئة Access ومصفوفة الأدوار.

## إعادة الفحوص

```sh
npm run lint
npm run check
npm test
npm run build
npm audit --audit-level=high
npx --no-install playwright install --with-deps chromium firefox webkit
npm run e2e
```

يمكن تحديد CHROMIUM_PATH لنسخة Chromium محلية وتشغيل npm run e2e -- --project chromium. لإعادة إنشاء المعاينات فعّل CAPTURE=1 في اختبار Chromium فقط ثم شغّل node scripts/views.mjs. شغّل node scripts/brand.mjs عند تعديل ألوان الشعار أو مساراته وراجع الفروق.

## وثائق القرار

[المنتج](PRODUCT.md) · [التصميم](DESIGN.md) · [المعمارية](ARCHITECTURE.md) · [الأمان](SECURITY.md) · [الفهرس](docs/BOOKS-INVENTORY.md) · [البيانات](docs/DATABASE.md) · [الواجهات](docs/API.md) · [التشغيل](docs/DEPLOYMENT.md) · [الخطة](ROADMAP.md)

## المعاينة

تتيح [الصفوف](https://kuwaiti-books-staging.eleensd.workers.dev/grades/) و[معرض الأغلفة](https://kuwaiti-books-staging.eleensd.workers.dev/covers/) تجربة ١١٩ كتابًا دون تسجيل. اختر الثانوية ثم الثاني عشر ثم العلمي ثم الأحياء، وافتح القارئ. أربع نسخ موقوفة عن النشر ونسختان تحتاجان تدقيقًا يدويًا. تبقى [عينات الاختبار الأربع](https://kuwaiti-books-staging.eleensd.workers.dev/library/?samples=1) مستقلة. الإدارة محجوبة. راجع [حدود التجربة](docs/DEPLOYMENT.md).
