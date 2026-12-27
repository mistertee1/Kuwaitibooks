PRAGMA foreign_keys=ON;
CREATE TABLE years(id TEXT PRIMARY KEY);
CREATE TABLE stages(id TEXT PRIMARY KEY, label TEXT NOT NULL);
INSERT INTO stages VALUES ('primary','الابتدائي'),('middle','المتوسط'),('secondary','الثانوي');
CREATE TABLE grades(id INTEGER PRIMARY KEY CHECK(id BETWEEN 1 AND 12),stage TEXT NOT NULL REFERENCES stages(id));
INSERT INTO grades VALUES (1,'primary'),(2,'primary'),(3,'primary'),(4,'primary'),(5,'primary'),(6,'middle'),(7,'middle'),(8,'middle'),(9,'middle'),(10,'secondary'),(11,'secondary'),(12,'secondary');
CREATE TABLE subjects(id TEXT PRIMARY KEY,label TEXT NOT NULL);
CREATE TABLE curriculum(
 id INTEGER PRIMARY KEY,year TEXT NOT NULL REFERENCES years(id),grade INTEGER NOT NULL REFERENCES grades(id),
 semester INTEGER NOT NULL CHECK(semester IN (1,2)), track TEXT NOT NULL CHECK(track IN ('common','science','literary') AND (grade>=11 OR track='common')),
 subject TEXT NOT NULL REFERENCES subjects(id), UNIQUE(year,grade,semester,track,subject));
CREATE TABLE sources(id INTEGER PRIMARY KEY, label TEXT NOT NULL, url TEXT NOT NULL CHECK(url LIKE 'https://elibrary.moe.edu.kw/%'),checked_at TEXT);
CREATE TABLE books(id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 3 AND 120 AND id NOT GLOB '*[^a-z0-9-]*'),
 course INTEGER NOT NULL REFERENCES curriculum(id),kind TEXT NOT NULL,edition TEXT NOT NULL CHECK(length(edition)>0),title TEXT NOT NULL,search_key TEXT NOT NULL,
 source INTEGER NOT NULL REFERENCES sources(id), UNIQUE(course,kind,edition));
CREATE TABLE inventory(
 id INTEGER PRIMARY KEY, object_key TEXT NOT NULL, etag TEXT NOT NULL, bytes INTEGER NOT NULL CHECK(bytes>0),hint TEXT,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','quarantined','clean','conflict')),
 sha256 TEXT CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^a-f0-9]*'), pages INTEGER CHECK(pages>0),UNIQUE(object_key,etag,bytes));
CREATE INDEX inventory_hash ON inventory(sha256);
CREATE TABLE versions(
 id INTEGER PRIMARY KEY,book TEXT NOT NULL REFERENCES books(id),asset INTEGER NOT NULL UNIQUE REFERENCES inventory(id),
 level INTEGER CHECK(level IN (1,2)),rights_ref TEXT,preview_checked TEXT,edition_checked TEXT,
 state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','reviewing','approved','published','withdrawn','archived')));
CREATE UNIQUE INDEX one_live ON versions(book) WHERE state='published';
CREATE TABLE reviews(version INTEGER NOT NULL REFERENCES versions(id),reviewer TEXT NOT NULL, evidence TEXT NOT NULL CHECK(length(trim(evidence))>0),created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(version,reviewer));
CREATE TABLE tasks(id INTEGER PRIMARY KEY,version INTEGER REFERENCES versions(id),reason TEXT NOT NULL,closed TEXT);
CREATE INDEX open_tasks ON tasks(version,closed);
CREATE TABLE admins(subject TEXT PRIMARY KEY,role TEXT CHECK(role IN ('owner','analyst','catalog','reviewer','publisher','support')) NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE audit(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,result TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE sync_runs(id INTEGER PRIMARY KEY,actor TEXT NOT NULL,cursor TEXT,count INTEGER NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE reports(id INTEGER PRIMARY KEY,version INTEGER NOT NULL REFERENCES versions(id), page INTEGER NOT NULL CHECK(page>=1),reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE metrics(hour TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 0,event TEXT NOT NULL,total INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(hour,version,event));
CREATE TABLE intents(id TEXT PRIMARY KEY,version INTEGER NOT NULL REFERENCES versions(id),created TEXT DEFAULT CURRENT_TIMESTAMP,served INTEGER DEFAULT 0);
CREATE INDEX expiry ON intents(created);
CREATE VIEW eligible AS
 SELECT b.id,b.title,b.edition,b.kind,b.search_key,c.year,c.grade,c.semester,c.track,c.subject,s.label AS subject_name,
 o.label AS source_name,o.url AS source,v.id AS version,v.state,v.level,i.pages,i.bytes,i.object_key,i.etag
 FROM versions v JOIN books b ON b.id=v.book JOIN curriculum c ON c.id=b.course JOIN subjects s ON s.id=c.subject
 JOIN sources o ON o.id=b.source JOIN inventory i ON i.id=v.asset
 WHERE o.checked_at IS NOT NULL AND length(trim(v.rights_ref))>0 AND v.preview_checked IS NOT NULL AND v.edition_checked IS NOT NULL
 AND v.level IS NOT NULL AND i.state='clean' AND i.pages IS NOT NULL AND i.sha256 IS NOT NULL AND i.object_key GLOB 'published/*.pdf'
 AND (SELECT count(*) FROM reviews WHERE version=v.id)>=2
 AND NOT EXISTS (SELECT 1 FROM tasks WHERE version=v.id AND closed IS NULL);
CREATE VIEW live AS SELECT * FROM eligible WHERE state='published';
CREATE TRIGGER protect_initial BEFORE INSERT ON versions WHEN NEW.state<>'draft' BEGIN SELECT RAISE(ABORT,'draft required'); END;
CREATE TRIGGER version_flow BEFORE UPDATE OF state ON versions WHEN NOT (
 (OLD.state='draft' AND NEW.state='reviewing') OR
 (OLD.state='reviewing' AND NEW.state='approved' AND EXISTS (SELECT 1 FROM eligible WHERE version=OLD.id)) OR
 (OLD.state='approved' AND NEW.state='published' AND EXISTS (SELECT 1 FROM eligible WHERE version=OLD.id)) OR
 (OLD.state='published' AND NEW.state='withdrawn') OR
 (OLD.state='withdrawn' AND NEW.state='archived'))
 BEGIN SELECT RAISE(ABORT,'invalid transition'); END;
CREATE TRIGGER pin_asset BEFORE UPDATE OF book,asset ON versions BEGIN SELECT RAISE(ABORT,'new version required'); END;
CREATE TRIGGER pin_object BEFORE UPDATE OF object_key,etag,bytes ON inventory BEGIN SELECT RAISE(ABORT,'immutable object'); END;
CREATE TRIGGER review_flow BEFORE INSERT ON reviews WHEN NOT EXISTS(SELECT 1 FROM versions WHERE id=NEW.version AND state='reviewing') BEGIN SELECT RAISE(ABORT,'review closed'); END;
CREATE TRIGGER count_intent AFTER INSERT ON intents BEGIN
 INSERT INTO metrics VALUES(strftime('%Y-%m-%dT%H','now'),NEW.version,'download_requested',1) ON CONFLICT DO UPDATE SET total=total+1;
END;
CREATE TRIGGER count_success AFTER UPDATE OF served ON intents WHEN NEW.served=1 AND OLD.served=0 BEGIN
 INSERT INTO metrics VALUES(strftime('%Y-%m-%dT%H','now'),NEW.version,'download_response_success',1) ON CONFLICT DO UPDATE SET total=total+1;
END;
