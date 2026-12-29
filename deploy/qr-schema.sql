-- Apply to a NEW dedicated QR analytics database only, not the admin/catalog DB.
CREATE TABLE IF NOT EXISTS qr_daily (
  day TEXT NOT NULL,
  target TEXT NOT NULL,
  grade INTEGER NOT NULL CHECK(grade BETWEEN 0 AND 12),
  track TEXT NOT NULL,
  subject TEXT NOT NULL,
  hits INTEGER NOT NULL CHECK(hits >= 0),
  PRIMARY KEY (day,target)
) WITHOUT ROWID;
