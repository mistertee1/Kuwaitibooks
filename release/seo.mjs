import {catalogMain} from "./catalog-cards.mjs";
import {glyph} from "./catalog-icons.mjs";
import { gradeDescription, metaDescription, trail } from "./search-metadata.mjs";
import { files, subjects, catalogue } from "./study-model.mjs";
import { filename, studyTitle, gradeLabel, grades, subjectPath, esc } from "./seo-titles.mjs";
import { studyRelease, deliver } from "./study-delivery.mjs";

import { html, information } from "./public.mjs";
const origin="https://kuwaitibooks.com";
import {curriculum,rows} from "./curriculum.mjs";
export {curriculum};
const pdfs=new Map([...files.values()].map(v=>[filename(v),v]));
if(pdfs.size!==files.size)throw Error("Duplicate PDF name");
const available=(r,m)=>[...files.values()].filter(v=>m?.has(v.slug)&&v.grade===r.grade&&v.track===r.track&&v.subject===r.subject);
const label=r=>subjects[r.subject]+" "+gradeLabel(r);
const breadcrumb=(r)=>[["الرئيسية","/"],["الصفوف","/grades"],["الصف "+grades[r.grade],"/grades/"+r.grade],[label(r),subjectPath(r)]];
const enabled=(env,m)=>env.ENVIRONMENT==="production"&&env.SEO_PUBLIC==="true"&&!!m;
const secure={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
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
   urls.push("/","/grades","/study/",...information,...catalogue.filter(s=>s.count).map(s=>"/study/"+s.key+"/"));
   for(const g of new Set(rows.filter(r=>available(r,m).length).map(r=>r.grade)))urls.push("/grades/"+g);
   for(const [path,r] of curriculum)if(available(r,m).length)urls.push(path);
   for(const [name,v] of pdfs)if(m.has(v.slug))urls.push("/pdf/"+name,"/study/"+v.slug+"/");
  }
  return send(200,'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(p=>'<url><loc>'+esc(origin+p)+'</loc></url>').join("")+'</urlset>',"application/xml; charset=utf-8");
 }
 const normal=p.endsWith("/")?p.slice(0,-1):p;
 if(normal!==p&&(normal==="/grades"||curriculum.has(normal)||/^\/grades\/([1-9]|1[0-2])$/.test(normal)))return send(308,null,"text/plain",false,{Location:origin+normal});
 const g=/^\/grades\/([1-9]|1[0-2])$/.exec(p),r=curriculum.get(p);
 if(!r&&!g&&p!=="/grades")return send(404,"");
 const records=r?available(r,m):[];
 const active=rows.map(x=>[x,available(x,m).length]).filter(([,n])=>n);
 const selected=active.map(([x])=>x).filter(x=>!g||x.grade===Number(g[1]));
 const title=r?"مذكرات "+label(r)+" الفصل الأول":g?"مذكرات ومواد الصف "+grades[Number(g[1])]+" الفصل الأول":"صفوف ومواد المنهج الكويتي الفصل الأول";
 const description=r?("مذكرات "+label(r)+" في المنهج الكويتي للفصل الدراسي الأول. "+(records.length?"تصفّح "+records.length+" ملف PDF متاحًا بحسب نوع المذكرة.":"فهرس المادة، لم ترفع ملفاتها بعد.")+" كويتي بوكس."):g ? gradeDescription(grades[Number(g[1])], selected) : metaDescription(p);
 const index=live&&(r?records.length>0:selected.length>0);
 const crumbs=r?breadcrumb(r).slice(0,-1):[["الرئيسية","/"],...(g?[["الصفوف","/grades"]]:[])];
 const nav='<nav class="crumbs" aria-label="مسار الرجوع">'+crumbs.map(([name,path],i)=>'<a href="'+path+'">'+glyph(["house","library-big","graduation-cap"][i])+esc(name)+'</a>').join(glyph("chevron-left"))+'</nav>';
 const main=catalogMain({r,grade:g?Number(g[1]):0,nav,title,records,active});
 const structured=r?[{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:breadcrumb(r).map(([name,path],i)=>({"@type":"ListItem",position:i+1,name,item:origin+path}))},{"@context":"https://schema.org","@type":"CollectionPage",name:title,description,url:origin+p,inLanguage:"ar-KW",mainEntity:{"@type":"ItemList",itemListElement:records.map((v,i)=>({"@type":"ListItem",position:i+1,item:{"@type":"Book",name:studyTitle(v,subjects[v.subject]),url:origin+"/pdf/"+filename(v),inLanguage:"ar"}}))}}]:g ? trail([["الصفوف", "/grades"], ["الصف " + grades[Number(g[1])], p]]) : trail([["الصفوف", p]]);
 return send(200,html(p,{title,description,main,index,canonical:origin+p,structured}),"text/html; charset=utf-8",index);
}
