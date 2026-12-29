import { files, subjects } from "./study-model.mjs";
import { filename, studyTitle, gradeLabel, grades, subjectPath, esc } from "./seo-titles.mjs";
import { studyRelease, deliver } from "./study-delivery.mjs";
import { readLibrary } from "./library.mjs";
import { html } from "./public.mjs";
const origin="https://kuwaitibooks.com";
const rows=[];
function add(grade,track,names){for(const subject of names.split(" "))rows.push({grade,track,subject});}
for(let g=1;g<=5;g++)add(g,"common","arabic digital english islamic math quran science watani");
for(let g=6;g<=9;g++)add(g,"common","arabic digital english home islamic kuwait math quran science");
add(10,"common","arabic balagha biology chemistry english islamic it kuwait math nahw physics quran");
add(11,"common","arabic balagha english islamic it nahw quran");
add(11,"literary","french geography history math psychology");
add(11,"science","biology chemistry geology math physics");
add(12,"common","arabic constitution english islamic it quran");
add(12,"literary","french geography history math philosophy");
add(12,"science","biology chemistry math physics");
export const curriculum=new Map(rows.map(r=>[subjectPath(r),r]));
if(curriculum.size!==120)throw Error("QR inventory mismatch");
const pdfs=new Map([...files.values()].map(v=>[filename(v),v]));
if(pdfs.size!==files.size)throw Error("Duplicate PDF name");
const available=(r,m)=>[...files.values()].filter(v=>m?.has(v.slug)&&v.grade===r.grade&&v.track===r.track&&v.subject===r.subject);
const label=r=>subjects[r.subject]+" "+gradeLabel(r);
const link=(p,t)=>'<a href="'+esc(p)+'">'+esc(t)+'</a>';
const breadcrumb=(r)=>[["الرئيسية","/"],["الصفوف","/grades"],["الصف "+grades[r.grade],"/grades/"+r.grade],[label(r),subjectPath(r)]];
const enabled=(env,m)=>env.ENVIRONMENT==="production"&&env.SEO_PUBLIC==="true"&&!!m;
const secure={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
export async function seoResponse(req,env){
 const u=new URL(req.url),p=u.pathname;
 if(!["/robots.txt","/sitemap.xml","/grades"].includes(p)&&!p.startsWith("/grades/")&&!p.startsWith("/pdf/"))return null;
 const send=(status,body,type="text/html; charset=utf-8",index=false,extra={})=>new Response(req.method==="HEAD"?null:body,{status,headers:{...secure,"Content-Type":type,"X-Robots-Tag":index?"index, follow":"noindex, nofollow",...extra}});
 if(u.search)return send(404,"");
 if(p.startsWith("/pdf/")){const v=pdfs.get(p.slice(5));return v?deliver(req,env,v.slug,false,true):send(404,"");}
 let m=null;try{m=await studyRelease(env);}catch{}
 const live=enabled(env,m);
 if(p==="/robots.txt")return send(200,live?"User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /favorites/\nSitemap: "+origin+"/sitemap.xml\n":"User-agent: *\nDisallow: /\n","text/plain; charset=utf-8");
 if(p==="/sitemap.xml"){
  const urls=[];
  if(live){
   urls.push("/","/grades");
   for(const g of new Set(rows.filter(r=>available(r,m).length).map(r=>r.grade)))urls.push("/grades/"+g);
   for(const [path,r] of curriculum)if(available(r,m).length)urls.push(path);
   for(const [name,v] of pdfs)if(m.has(v.slug))urls.push("/pdf/"+name);
   let books=null;try{books=await readLibrary(env);}catch{}
   if(books?.length){urls.push("/books/");for(const b of books)urls.push("/books/"+b.version+"/");}
  }
  return send(200,'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(origin+p)+'</loc></url>').join("")+'</urlset>',"application/xml; charset=utf-8");
 }
 const normal=p.endsWith("/")?p.slice(0,-1):p;
 if(normal!==p&&(normal==="/grades"||curriculum.has(normal)||/^\/grades\/([1-9]|1[0-2])$/.test(normal)))return send(308,null,"text/plain",false,{Location:origin+normal});
 const g=/^\/grades\/([1-9]|1[0-2])$/.exec(p),r=curriculum.get(p);
 if(!r&&!g&&p!=="/grades")return send(404,"");
 const records=r?available(r,m):[];
 const selected=g?rows.filter(x=>x.grade===Number(g[1])):rows;
 const title=r?"مذكرات "+label(r)+" الفصل الأول":g?"مذكرات ومواد الصف "+grades[Number(g[1])]+" الفصل الأول":"صفوف ومواد المنهج الكويتي الفصل الأول";
 const description=r?("مذكرات "+label(r)+" في المنهج الكويتي للفصل الدراسي الأول. "+(records.length?"تصفّح "+records.length+" ملف PDF متاحًا بحسب نوع المذكرة.":"فهرس المادة، لم ترفع ملفاتها بعد.")+" كويتي بوكس."):"تصفح الصفوف والمواد الدراسية في الكويت للفصل الأول.";
 const index=live&&(r?records.length>0:selected.some(x=>available(x,m).length));
 const nav=r?'<nav class="crumbs">'+breadcrumb(r).slice(0,-1).map(([name,path])=>link(path,name)).join(" › ")+'</nav>':'<nav class="crumbs">'+link("/","الرئيسية")+' › '+link("/grades","الصفوف")+'</nav>';
 const cards=r?(records.length?records.map(v=>{const t=studyTitle(v,subjects[v.subject]);return '<section class="course"><h2>'+esc(t)+'</h2><div class="picks">'+link("/study/"+v.slug+"/","معاينة "+t)+link("/pdf/"+filename(v),"تحميل PDF "+t)+'</div></section>';}).join(""):'<p>لم ترفع مذكرات هذه المادة بعد.</p>'):selected.map(x=>'<section class="course">'+link(subjectPath(x),label(x))+'<p>'+available(x,m).length+' ملفًا متاحًا</p></section>').join("");
 const main=nav+'<h1>'+esc(title)+'</h1><p>'+esc(description)+'</p>'+(r?'<div class="picks">'+link("/books/?grade="+r.grade+"&subject="+r.subject+"&track="+r.track,"الكتب المدرسية")+'</div>':'<div class="picks">'+Array.from({length:12},(_,i)=>link("/grades/"+(i+1),"الصف "+grades[i+1])).join(" · ")+'</div>')+'<section class="group-list">'+cards+'</section>'+(r?'<h2>مواد الصف</h2><div class="picks">'+rows.filter(x=>x.grade===r.grade&&subjectPath(x)!==p).map(x=>link(subjectPath(x),label(x))).join(" · ")+'</div>':"");
 const structured=r?[{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:breadcrumb(r).map(([name,path],i)=>({"@type":"ListItem",position:i+1,name,item:origin+path}))},{"@context":"https://schema.org","@type":"CollectionPage",name:title,description,url:origin+p,inLanguage:"ar-KW",mainEntity:{"@type":"ItemList",itemListElement:records.map((v,i)=>({"@type":"ListItem",position:i+1,item:{"@type":"Book",name:studyTitle(v,subjects[v.subject]),url:origin+"/pdf/"+filename(v),inLanguage:"ar"}}))}}]:[];
 return send(200,html(p,{title,description,main,index,canonical:origin+p,structured}),"text/html; charset=utf-8",index);
}
