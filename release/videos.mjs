import {glyph,subjectIcon,badge} from "./catalog-icons.mjs";
import catalogue from "../src/lib/video-catalogue.json" with { type: "json" };
const ar = (n) => n.toLocaleString("ar-EG");
const stats = (entries) => '<div class="video-stats">' + entries.map(([n,l])=>'<div><strong>'+ar(n)+'</strong><span>'+l+'</span></div>').join("")+'</div>';
const notice = '<p class="video-notice">هذا فهرس خطة الدروس للفصل الأول. لا توجد فيديوهات منشورة حاليًا.</p>';
export function videoView(path) {
  if (path === "/videos/") return {title:"دروس الفيديو", main:'<section class="line"><h1 class="subject-name">'+glyph("video")+'دروس الفيديو</h1><span>الفصل الأول</span></section>'+notice+stats([[catalogue.length,"مادة"],[catalogue.reduce((n,r)=>n+r.total,0),"درسًا مخططًا"],[catalogue.reduce((n,r)=>n+r.ideas,0),"فكرة تعليمية"]])+'<nav class="picks" aria-label="الصفوف">'+Array.from({length:12},(_,i)=>'<a class="action" href="#grade-'+(i+1)+'">الصف '+ar(i+1)+'</a>').join("")+'</nav>'+Array.from({length:12},(_,i)=>{const g=i+1;return '<section class="shelf" id="grade-'+g+'"><h2>الصف '+ar(g)+'</h2><div class="group-list">'+catalogue.filter(x=>x.grade===g).map(x=>'<a class="tile" href="/videos/'+g+'/'+x.id+'/">'+badge(subjectIcon(x.id))+'<div><strong>'+x.name+'</strong><small>'+x.track+' · '+ar(x.chapters)+' فصول</small><span>'+ar(x.total)+' درسًا مخططًا</span></div></a>').join("")+'</div></section>'}).join("")};
  const m=/^\/videos\/([1-9]|1[0-2])\/([a-z0-9-]+)\/$/.exec(path);
  const s=m&&catalogue.find(x=>x.grade===Number(m[1])&&x.id===m[2]);
  if(!s) return null;
  let first=1;
  const groups=s.chapterLessons?.map((count,i)=>{const row={label:"الفصل "+ar(i+1),count,first};first+=count;return row;})||[{label:"ترتيب الدروس المخطط",count:s.lessons,first:1}];
  return {title:"دروس "+s.name,main:'<nav class="crumbs"><a href="/videos/#grade-'+s.grade+'">العودة إلى الصف</a></nav><h1 class="subject-name">'+subjectIcon(s.id)+s.name+'</h1><p>الصف '+ar(s.grade)+' · '+s.track+' · الفصل الأول</p>'+stats([[s.total,"درسًا مخططًا"],[s.chapters,"فصول"],[s.ideas,"فكرة"],[s.questions,"سؤال امتحان"]])+notice+groups.map(g=>'<section class="shelf"><h2>'+g.label+'</h2><ol class="video-lessons">'+Array.from({length:g.count},(_,i)=>'<li>الدرس '+ar(g.first+i)+'<small>قيد الإعداد</small></li>').join("")+'</ol></section>').join("")+(s.review?'<section class="shelf"><h2>المراجعة الختامية</h2><p>ملحق المراجعة · قيد الإعداد</p></section>':"")};
}
