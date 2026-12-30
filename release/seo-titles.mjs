export const grades = ["","الأول الابتدائي","الثاني الابتدائي","الثالث الابتدائي","الرابع الابتدائي","الخامس الابتدائي","السادس المتوسط","السابع المتوسط","الثامن المتوسط","التاسع المتوسط","العاشر الثانوي","الحادي عشر","الثاني عشر"];
const track = r => r.track === "science" ? " العلمي" : r.track === "literary" ? " الأدبي" : "";
export const gradeLabel = r => "للصف " + grades[r.grade] + track(r);
export const bookTitle = r => "حل كتاب " + r.title + " " + gradeLabel(r) + " الفصل الأول";
const kinds = {memo:"ملخص","quick-revision":"مراجعة سريعة","question-bank":"بنك أسئلة","model-exam":"نموذج اختبار",terms:"مصطلحات وتعاريف","mind-maps":"خرائط ذهنية","short-tests":"اختبارات قصيرة","past-exams":"اختبارات سابقة","language-functions":"وظائف لغوية"};
export const studyTitle = (v, subject) => (v.key === "language-functions" ? "الوظائف اللغوية في الإنجليزية" : kinds[v.key] + " " + subject) + " " + gradeLabel(v) + " الفصل الأول" + (v.model ? " النموذج " + (v.model===1?"الأول":"الثاني") : "") + (v.edition==="single"?"":v.edition==="solved"?" مع الحل":" دون حل");
export const filename = v => "kuwaiti-books-"+(v.subject==="math"?"maths":v.subject)+"-"+v.grade+(v.track==="literary"?"-lit":"")+"-s1-"+v.key+(v.model?"-"+v.model:"")+(v.edition==="single"?"":"-"+v.edition)+".pdf";
export const subjectPath = v => "/grades/"+v.grade+"/"+(v.grade>=11?v.track+"/":"")+v.subject;
export const esc = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
