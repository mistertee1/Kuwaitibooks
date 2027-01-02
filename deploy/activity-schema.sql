CREATE TABLE IF NOT EXISTS usage_daily(
 day TEXT NOT NULL, asset TEXT NOT NULL, grade INTEGER NOT NULL, subject TEXT NOT NULL,
 track TEXT NOT NULL, event TEXT NOT NULL, total INTEGER NOT NULL CHECK(total>=0),
 PRIMARY KEY(day,asset,event)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS feedback(page INTEGER NOT NULL CHECK(page BETWEEN 1 AND 5000),asset TEXT NOT NULL,reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS control(key TEXT PRIMARY KEY, enabled INTEGER CHECK(enabled IN (0,1)));
CREATE TABLE IF NOT EXISTS control_log(action TEXT,target TEXT,result TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS activity_hourly(
 day TEXT NOT NULL, hour INTEGER NOT NULL CHECK(hour BETWEEN 0 AND 23),
 metric TEXT NOT NULL, traffic_class TEXT NOT NULL
   CHECK(traffic_class IN ('qualified','automated','unclassified')),
 total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 PRIMARY KEY(day,hour,metric,traffic_class)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lab_daily(
 day TEXT NOT NULL, metric TEXT NOT NULL,
 grade INTEGER NOT NULL DEFAULT 0 CHECK(grade BETWEEN 0 AND 12),
 track TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '',
 semester INTEGER NOT NULL DEFAULT 0 CHECK(semester IN (0,1,2)),
 document_type TEXT NOT NULL DEFAULT '', format TEXT NOT NULL DEFAULT '',
 source_kind TEXT NOT NULL DEFAULT '', total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 PRIMARY KEY(day,metric,grade,track,subject,semester,document_type,format,source_kind)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lab_topic_daily(
 day TEXT NOT NULL, lesson_id TEXT NOT NULL, metric TEXT NOT NULL,
 total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 PRIMARY KEY(day,lesson_id,metric)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lab_design_daily(
 day TEXT NOT NULL, template_id TEXT NOT NULL DEFAULT '',
 image_action TEXT NOT NULL DEFAULT '', pages_bucket TEXT NOT NULL DEFAULT '',
 metric TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 PRIMARY KEY(day,template_id,image_action,pages_bucket,metric)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lab_quality_daily(
 day TEXT NOT NULL, category TEXT NOT NULL, result TEXT NOT NULL,
 total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 PRIMARY KEY(day,category,result)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS lab_settings(
 key TEXT PRIMARY KEY, value TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1, reason TEXT NOT NULL DEFAULT '',
 updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lab_knowledge_review(
 source_id TEXT PRIMARY KEY, lesson_id TEXT NOT NULL DEFAULT '',
 state TEXT NOT NULL CHECK(state IN ('approved','partial','reviewing','missing','suspended')),
 evidence TEXT NOT NULL DEFAULT '', reviewer TEXT NOT NULL DEFAULT '',
 version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lab_ai_budget(
 cycle_day TEXT PRIMARY KEY, approved_limit INTEGER NOT NULL DEFAULT 0 CHECK(approved_limit>=0),
 reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0),
 used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),
 blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked>=0),
 reconciled INTEGER NOT NULL DEFAULT 0 CHECK(reconciled IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lab_metric_coverage(
 metric TEXT PRIMARY KEY, started_day TEXT NOT NULL,
 methodology TEXT NOT NULL DEFAULT 'v2', quality TEXT NOT NULL DEFAULT 'measured'
);
CREATE TABLE IF NOT EXISTS lab_event_dedupe(
 dedupe_key TEXT PRIMARY KEY, stage TEXT NOT NULL,
 day TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lab_dedupe_expiry ON lab_event_dedupe(expires_at);
INSERT OR IGNORE INTO lab_settings(key,value) VALUES
 ('lab_enabled','1'),('lab_report','1'),('lab_project','1'),('lab_research','1'),
 ('lab_ai','0'),('lab_knowledge','1'),('lab_export','1'),('lab_rating','1'),
 ('lab_experimental','0'),('lab_ai_daily_limit','0');
