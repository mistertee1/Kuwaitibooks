import { glyph } from "../../release/catalog-icons.mjs";
export const lab = () => `<section class="lab" id="lab">
<div class="lab-heading"><div><a href="/">الرئيسية</a> ‹ أدوات الدراسة<h1>مختبر الطالب</h1><p>اختر الصف والمادة، ثم جرّب درسًا بعلامة «مرجع بالصفحة» لتوليد تقرير أو مشروع أو بحث قابل للتعديل.</p></div><span>${glyph("shield-check")} تبقى بياناتك على جهازك</span></div>
<div class="lab-grid"><section class="lab-box lab-fields"><h2>${glyph("pen-line")} إعداد المستند</h2>
<div class="lab-split">
<label>نوع المستند<select id="kind"><option value="report">تقرير</option><option value="project">مشروع</option><option value="research">بحث</option></select></label>
<label>الحد الأقصى للصفحات<select id="pages"><option selected>1</option><option>2</option><option>3</option><option>5</option><option>10</option></select></label>
<label>الصف<select id="grade"></select></label><label id="track-label" hidden>المسار<select id="track"><option value="all">كل المسارات</option><option value="science">علمي والمشترك</option><option value="literary">أدبي والمشترك</option></select></label><label>المادة<select id="subject"></select></label></div>
<p id="scope" hidden></p><label>ابحث داخل المادة<input id="find-topic" type="search" maxlength="100" autocomplete="off" dir="auto" placeholder="اسم الدرس أو مفهوم من المنهج"></label>
<div id="matches" aria-live="polite" hidden></div>
<label>دروس الفصل الأول<select id="lesson"></select></label>
<label id="axis-label">محور الدرس<select id="axis"></select></label>
<label id="goal-label" hidden>متطلب المعلم<select id="goal"><option value="overview">شرح متكامل للدرس</option><option value="compare">مقارنة المادة الرمادية والبيضاء</option><option value="functions">تفسير حركة التقاط الكرة</option></select></label>
<label id="task-label" hidden>متطلب المعلم<select id="task"><option value="overview">شرح الدرس</option><option value="questions">سؤال وجواب</option><option value="practice">تطبيق عملي</option></select></label>
<label>أسلوب العرض<select id="variant"><option value="0">شرح متسلسل</option><option value="1">أفكار رئيسة</option><option value="2">أمثلة وتطبيقات</option></select></label>
<label>عنوان الموضوع<input id="topic" maxlength="110" dir="auto"></label>
<p id="coverage"></p><details id="evidence" hidden><summary>راجع مواضع الشرح</summary><div id="locators"></div></details>
<label>ملاحظات إضافية (اختياري)<textarea id="notes" rows="4" maxlength="12000" dir="auto" placeholder="اكتب كل فكرة في سطر. يمكنك تعديل الفقرات بعد توليد المستند."></textarea></label>
<label>مراجع إضافية (اختياري)<textarea id="sources" dir="auto" maxlength="1300" rows="2" placeholder="اسم الكتاب أو المرجع ورقم الصفحة"></textarea></label>
<button type="button" id="create" class="lab-solid">${glyph("file-text")} توليد المستند</button>
<details open><summary>بيانات الطالب</summary><div class="lab-split"><label>اسم الطالب<input id="pupil" maxlength="65" placeholder="اختياري" autocomplete="off" dir="auto"></label><label>الصف والشعبة<input id="group" maxlength="35" placeholder="مثال ١٢ / ١" autocomplete="off" dir="auto"></label></div>
<label class="lab-check"><input id="cover" type="checkbox"> إضافة غلاف مستقل</label></details>
<details><summary>التصميم والصورة</summary><div class="lab-split"><label>النمط<select id="layout"><option>عصري</option><option>رسمي</option><option>تحريري</option><option>بطاقات</option><option>إبداعي</option></select></label><label>لون العناوين<select id="accent"></select></label></div>
<label>حجم الرسم<select id="scale"><option value="1">عادي</option><option value="0.8">صغير</option><option value="1.16">كبير</option></select></label><label>تعليق أسفل الرسم<input id="caption" maxlength="90" dir="auto" placeholder="اختياري"></label>
<label>صورة من جهازك<input id="upload" type="file" accept="image/png,image/jpeg,image/webp"></label><small>PNG أو JPEG أو WebP حتى ٥ ميغابايت</small><button id="clear">استعادة الصورة الافتراضية</button></details>
</section><section class="lab-box lab-view"><div class="lab-row"><h2>${glyph("eye")} معاينة المستند</h2><div class="lab-row"><button id="prev" aria-label="الصفحة السابقة">${glyph("chevron-right")}</button><b id="position" aria-live="polite"></b><button id="next" aria-label="الصفحة التالية">${glyph("chevron-left")}</button></div></div>
<div class="lab-preview"><canvas id="preview" aria-label="صفحة المستند"></canvas></div>
<div class="lab-row lab-actions"><button id="pdf" class="lab-solid">${glyph("download")} تنزيل PDF</button><button id="word">Word</button><button id="print">طباعة بنص قابل للتحديد</button><button id="copy">نسخ النص</button></div>
<p role="status" id="lab-status"></p>
<div class="lab-row"><span>هل كانت المسودة مفيدة؟</span><button id="rate-helpful" type="button">مفيدة</button><button id="rate-unhelpful" type="button">غير مفيدة</button><label>سبب اختياري<select id="rate-reason"><option value="">بدون سبب</option><option value="content">المحتوى</option><option value="design">التصميم</option><option value="image">الصورة</option><option value="references">المراجع</option><option value="export">التصدير</option></select></label></div>
<label>تحرير النص الناتج<textarea id="edit" rows="7" maxlength="20000" dir="auto"></textarea></label><small>يتحدد طول المستند حسب المادة المتاحة. اكتب # قبل العنوان وضع --- في سطر مستقل لبدء صفحة. راجع النص والمصادر قبل التسليم.</small>
<div class="lab-row"><button id="add">إضافة قسم</button><button id="rewrite" hidden>تغيير عرض الفقرة</button><button id="undo">تراجع / إعادة</button></div><div class="lab-row" id="related"></div></section></div>
<div id="lab-print"></div></section>`;
