-- "Was ich kann" became one test that mixes all areas. The tables for separate rounds only ever held trial data.
DROP TABLE IF EXISTS skill_answers;
DROP TABLE IF EXISTS skill_rounds;

CREATE TABLE skill_tests (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  device_id TEXT REFERENCES devices(id) ON DELETE SET NULL,
  language TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  ending TEXT NOT NULL CHECK (ending IN ('done','left')),
  received_at INTEGER NOT NULL
);
CREATE INDEX skill_tests_circle ON skill_tests(circle_id, finished_at);

-- One row per area: how many tasks were shown, how many were right, and the level worked out from that.
CREATE TABLE skill_test_results (
  test_id TEXT NOT NULL REFERENCES skill_tests(id) ON DELETE CASCADE,
  area TEXT NOT NULL,
  asked INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  unknown INTEGER NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('can','partly','not-yet','open')),
  PRIMARY KEY (test_id, area)
);

CREATE TABLE skill_test_answers (
  test_id TEXT NOT NULL REFERENCES skill_tests(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  area TEXT NOT NULL,
  question_id TEXT NOT NULL,
  options TEXT NOT NULL,
  answer INTEGER NOT NULL,
  chosen INTEGER,
  outcome TEXT NOT NULL CHECK (outcome IN ('correct','wrong','unknown')),
  ms INTEGER NOT NULL,
  PRIMARY KEY (test_id, position)
);
