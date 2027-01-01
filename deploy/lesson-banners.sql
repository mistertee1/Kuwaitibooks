CREATE TABLE IF NOT EXISTS lesson_banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 90),
  label TEXT NOT NULL CHECK(length(label)<=65),
  video TEXT UNIQUE CHECK(video IS NULL OR length(video)=11),
  published INTEGER NOT NULL DEFAULT 0 CHECK(published IN (0,1)),
  locked INTEGER NOT NULL DEFAULT 0 CHECK(locked IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 1,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  CHECK(published=0 OR video IS NOT NULL)
);
