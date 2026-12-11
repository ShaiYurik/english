-- לומדים בכיף: מבנה מסד הנתונים הראשוני (Cloudflare D1 / SQLite)
-- תואם לתוכנית שלב 1 + שלב 2. כל הזמנים ב־ISO-8601 (UTC).

PRAGMA foreign_keys = ON;

-- משפחה = הורה אחד או יותר + ילדים
CREATE TABLE families (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE parents (
  id          TEXT PRIMARY KEY,
  family_id   TEXT NOT NULL REFERENCES families(id),
  name        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- הגדרות הילד: רק המנהל משנה אותן
CREATE TABLE children (
  id          TEXT PRIMARY KEY,            -- למשל yuvik, gil
  family_id   TEXT NOT NULL REFERENCES families(id),
  name        TEXT NOT NULL,
  grade       TEXT,
  gender      TEXT NOT NULL DEFAULT 'f' CHECK (gender IN ('f','m')),
  skin        TEXT NOT NULL,               -- sea, tennis, mall, dance, city
  settings    TEXT NOT NULL DEFAULT '{}',  -- JSON: noMemoryGame, autoRead, tabsPerSubject, zoom, cal, camera, readtext...
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- לינקים סודיים. נשמר רק ה־hash, לא הטוקן עצמו
CREATE TABLE access_links (
  token_hash  TEXT PRIMARY KEY,
  role        TEXT NOT NULL CHECK (role IN ('admin','parent','child')),
  parent_id   TEXT REFERENCES parents(id),
  child_id    TEXT REFERENCES children(id),
  label       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at  TEXT
);

-- עולם הילד: מקצוע → נושא → אי
CREATE TABLE subjects (
  id          TEXT PRIMARY KEY,
  child_id    TEXT NOT NULL REFERENCES children(id),
  name        TEXT NOT NULL,               -- 'אנגלית', 'כימיה וביולוגיה'
  sort        INTEGER NOT NULL DEFAULT 0,
  UNIQUE (child_id, name)
);

CREATE TABLE topics (
  id          TEXT PRIMARY KEY,
  subject_id  TEXT NOT NULL REFERENCES subjects(id),
  name        TEXT NOT NULL,
  sort        INTEGER NOT NULL DEFAULT 0,
  archived_at TEXT                         -- נושא ישן: עובר לארכיון, לא נמחק
);

CREATE TABLE islands (
  id           TEXT PRIMARY KEY,           -- ה־id מקובץ השיעור (נשמר במעבר, כדי שההתקדמות תישאר)
  child_id     TEXT NOT NULL REFERENCES children(id),
  topic_id     TEXT REFERENCES topics(id),
  status       TEXT NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft','pending_parent','active','archived','rejected')),
  lesson       TEXT NOT NULL,              -- ה־JSON המלא של האי (נבדק מול ה־schema)
  source       TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','import','ai')),
  upload_id    TEXT REFERENCES uploads(id),
  approved_by  TEXT REFERENCES parents(id),
  approved_at  TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX islands_child_status ON islands(child_id, status);

-- צילומים וטקסטים שהועלו. הקובץ עצמו ב־R2
CREATE TABLE uploads (
  id            TEXT PRIMARY KEY,
  child_id      TEXT NOT NULL REFERENCES children(id),
  uploaded_by   TEXT NOT NULL CHECK (uploaded_by IN ('child','parent','admin')),
  subject_hint  TEXT,
  note          TEXT,
  r2_keys       TEXT NOT NULL DEFAULT '[]', -- JSON array
  pages         INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'pending_cost'
                CHECK (status IN ('pending_cost','approved','processing','built','failed','rejected')),
  est_cost_usd  REAL,
  cost_approved_at TEXT,
  files_delete_after TEXT,                  -- 3 ימים אחרי אישור ההורה
  files_deleted_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX uploads_status ON uploads(status);

-- כל קריאה ל־Claude: לטובת מעקב עלויות
CREATE TABLE ai_jobs (
  id            TEXT PRIMARY KEY,
  upload_id     TEXT REFERENCES uploads(id),
  island_id     TEXT REFERENCES islands(id),
  kind          TEXT NOT NULL CHECK (kind IN ('build','revise')),
  model         TEXT,
  input_tokens  INTEGER,
  output_tokens INTEGER,
  cost_usd      REAL,
  status        TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  error         TEXT,
  parent_note   TEXT,                       -- "בקש תיקון"
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at   TEXT
);

-- התקדמות: כל תשובה כאירוע (לא גוש אחד)
CREATE TABLE progress_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id    TEXT NOT NULL REFERENCES children(id),
  island_id   TEXT,
  kind        TEXT NOT NULL,               -- answer, station_done, island_done, seen, session...
  data        TEXT NOT NULL DEFAULT '{}',
  device      TEXT,
  at          TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX progress_child_at ON progress_events(child_id, at);

-- מצב מצטבר של הילד (מה שהאפליקציה טוענת בכניסה). בשלב המעבר: אותו מבנה כמו היום
CREATE TABLE child_state (
  child_id    TEXT NOT NULL REFERENCES children(id),
  name        TEXT NOT NULL,               -- progress, classwords, zoom, schedule
  data        TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (child_id, name)
);

-- יומן יומי (מחליף את לשונית 'ימים' בגיליון)
CREATE TABLE daily_log (
  child_id    TEXT NOT NULL REFERENCES children(id),
  day         TEXT NOT NULL,               -- YYYY-MM-DD
  minutes     INTEGER NOT NULL DEFAULT 0,
  success_pct REAL,
  data        TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (child_id, day)
);

CREATE TABLE notices (
  id          TEXT PRIMARY KEY,
  child_id    TEXT NOT NULL REFERENCES children(id),
  who         TEXT NOT NULL CHECK (who IN ('child','viewer','all')),
  text        TEXT NOT NULL,
  until       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE push_subscriptions (
  endpoint    TEXT PRIMARY KEY,
  role        TEXT NOT NULL CHECK (role IN ('admin','parent','child')),
  child_id    TEXT REFERENCES children(id),
  parent_id   TEXT REFERENCES parents(id),
  sub         TEXT NOT NULL,               -- JSON מלא של ה־subscription
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE error_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  where_      TEXT NOT NULL,
  message     TEXT NOT NULL,
  at          TEXT NOT NULL DEFAULT (datetime('now'))
);
