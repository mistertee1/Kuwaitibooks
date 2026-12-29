-- Dedicated activity store. No Access subjects, client addresses or session data.
CREATE TABLE IF NOT EXISTS usage_daily(
 day TEXT NOT NULL, asset TEXT NOT NULL, grade INTEGER NOT NULL, subject TEXT NOT NULL,
 track TEXT NOT NULL, event TEXT NOT NULL, total INTEGER NOT NULL CHECK(total>=0),
 PRIMARY KEY(day,asset,event)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS feedback(page INTEGER NOT NULL CHECK(page BETWEEN 1 AND 5000),asset TEXT NOT NULL,reason TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS control(key TEXT PRIMARY KEY, enabled INTEGER CHECK(enabled IN (0,1)));
CREATE TABLE IF NOT EXISTS control_log(action TEXT,target TEXT,result TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
