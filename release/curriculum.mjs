import {subjectPath} from "./seo-titles.mjs";
export const rows=[];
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
