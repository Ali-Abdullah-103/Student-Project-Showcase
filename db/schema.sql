-- Student Project Showcase – SQLite schema (idempotent; run on every connection)
CREATE TABLE IF NOT EXISTS projects (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL CHECK (length(title) BETWEEN 4 AND 60),
  title_key  TEXT NOT NULL,                    -- lower-cased, whitespace-normalised title
  category   TEXT NOT NULL,
  semester   TEXT NOT NULL,
  course     TEXT NOT NULL,
  summary    TEXT NOT NULL CHECK (length(summary) BETWEEN 20 AND 240),
  email      TEXT NOT NULL,
  repo       TEXT NOT NULL DEFAULT '',
  demo       TEXT NOT NULL DEFAULT '',
  likes      INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
  added      TEXT NOT NULL,                    -- YYYY-MM-DD
  owner_key  TEXT,                             -- session owner token; NULL for seeded records
  UNIQUE (title_key, semester)                 -- rule: a title once per semester
);
CREATE TABLE IF NOT EXISTS project_members (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL,
  name       TEXT NOT NULL,
  PRIMARY KEY (project_id, position)
);
CREATE TABLE IF NOT EXISTS project_tags (
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  tag        TEXT NOT NULL,
  PRIMARY KEY (project_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_projects_semester ON projects(semester);
CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_key);
