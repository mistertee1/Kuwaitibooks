DROP VIEW eligible;
CREATE VIEW eligible AS
 SELECT b.id,b.title,b.edition,b.kind,b.search_key,c.year,c.grade,c.semester,c.track,c.subject,s.label AS subject_name,
 o.label AS source_name,o.url AS source,v.id AS version,v.state,v.level,i.pages,i.bytes,i.object_key,i.etag
 FROM versions v JOIN books b ON b.id=v.book JOIN curriculum c ON c.id=b.course JOIN subjects s ON s.id=c.subject
 JOIN sources o ON o.id=b.source JOIN inventory i ON i.id=v.asset
 WHERE length(trim(o.checked_at,char(9,10,11,12,13,32,160)))>0 AND length(trim(v.rights_ref,char(9,10,11,12,13,32,160)))>0
 AND length(trim(v.preview_checked,char(9,10,11,12,13,32,160)))>0 AND length(trim(v.edition_checked,char(9,10,11,12,13,32,160)))>0
 AND length(trim(b.edition,char(9,10,11,12,13,32,160)))>0
 AND v.level IS NOT NULL AND i.state='clean' AND i.pages IS NOT NULL AND i.sha256 IS NOT NULL AND i.object_key GLOB 'published/*.pdf'
 AND (SELECT count(*) FROM reviews WHERE version=v.id AND length(trim(evidence,char(9,10,11,12,13,32,160)))>0 AND length(trim(reviewer,char(9,10,11,12,13,32,160)))>0)>=2
 AND NOT EXISTS (SELECT 1 FROM tasks WHERE version=v.id AND closed IS NULL);
