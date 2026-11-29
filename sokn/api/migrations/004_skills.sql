-- "Was ich kann": one row per finished round, and one row per answered question.
CREATE TABLE skill_rounds (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  device_id TEXT REFERENCES devices(id) ON DELETE SET NULL,
  area TEXT NOT NULL,
  language TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  ending TEXT NOT NULL,
  asked INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  unknown INTEGER NOT NULL,
  received_at INTEGER NOT NULL
);
CREATE INDEX skill_rounds_circle ON skill_rounds(circle_id, finished_at);

CREATE TABLE skill_answers (
  round_id TEXT NOT NULL REFERENCES skill_rounds(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  question_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  options TEXT NOT NULL,
  answer INTEGER NOT NULL,
  chosen INTEGER,
  outcome TEXT NOT NULL CHECK (outcome IN ('correct','wrong','unknown')),
  ms INTEGER NOT NULL,
  PRIMARY KEY (round_id, position)
);
