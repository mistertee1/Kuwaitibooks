export const sections = [
  ["memo", "الملخصات", "notebook-text", "أفكار الدروس مرتّبة حسب الفصول"],
  [
    "quick-revision",
    "المراجعة السريعة",
    "timer",
    "أهم الأفكار والقوانين قبل الاختبار",
  ],
  ["question-bank", "بنوك الأسئلة", "clipboard-list", "تدرّب على أسئلة كل وحدة"],
  ["model-exam", "نماذج الاختبارات", "files", "النموذجان الأول والثاني"],
  ["terms", "مصطلحات وتعاريف", "book-a", "معاني المصطلحات وأمثلتها"],
  ["mind-maps", "الخرائط الذهنية", "network", "روابط بين مفاهيم كل فصل"],
  [
    "short-tests",
    "الاختبارات القصيرة",
    "book-marked",
    "اختبر فهمك لدروس الوحدة",
  ],
  ["past-exams", "الاختبارات السابقة", "history", "أسئلة مرتّبة حسب السنوات"],
  [
    "language-functions",
    "الوظائف اللغوية",
    "messages-square",
    "للغة الإنجليزية فقط",
  ],
] as const;

export const subjects: Record<string, string> = {
  arabic: "اللغة العربية",
  biology: "الأحياء",
  chemistry: "الكيمياء",
  constitution: "الدستور وحقوق الإنسان",
  english: "اللغة الإنجليزية",
  french: "اللغة الفرنسية",
  history: "التاريخ",
  islamic: "التربية الإسلامية",
  it: "تقنية المعلومات",
  math: "الرياضيات",
  philosophy: "الفلسفة",
  physics: "الفيزياء",
  quran: "القرآن الكريم",
  balagha: "فنون البلاغة",
  geography: "الجغرافيا",
  geology: "علم الأرض (الجيولوجيا)",
  nahw: "قواعد النحو والصرف",
  psychology: "علم النفس وعلم الاجتماع",
  kuwait: "الاجتماعيات",
  digital: "التقنية الرقمية",
  home: "الاقتصاد المنزلي",
  science: "العلوم",
  watani: "وطني",
};

export function studyLink(grade: number, track: string, subject = "") {
  const p = new URLSearchParams({ grade: String(grade) });
  if (grade >= 11 && ["science", "literary"].includes(track))
    p.set("track", track);
  if (subject) p.set("subject", subject);
  return "/study/?" + p;
}
