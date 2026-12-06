'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { CATEGORIES } = require('./constants');

const categoryList = CATEGORIES.map((c) => `'${c}'`).join(',');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  roll_no       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  department    TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','organiser')),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN (${categoryList})),
  description  TEXT NOT NULL DEFAULT '',
  venue        TEXT NOT NULL,
  -- Local wall-clock time, "YYYY-MM-DDTHH:MM" (a college fest happens in one time zone).
  start_time   TEXT NOT NULL,
  duration_min INTEGER NOT NULL DEFAULT 60 CHECK (duration_min BETWEEN 15 AND 720),
  -- 1 = solo event, N > 1 = team event with at most N members (leader included).
  team_size    INTEGER NOT NULL DEFAULT 1 CHECK (team_size BETWEEN 1 AND 10),
  fee          INTEGER NOT NULL DEFAULT 0 CHECK (fee >= 0),   -- per registration, in rupees; 0 = free
  capacity     INTEGER NOT NULL CHECK (capacity >= 1),         -- max participants (team members count)
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS registrations (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_code          TEXT NOT NULL UNIQUE,
  event_id          INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team_name         TEXT,
  participant_count INTEGER NOT NULL DEFAULT 1 CHECK (participant_count >= 1),
  amount_paid       INTEGER NOT NULL DEFAULT 0,
  payment_status    TEXT NOT NULL DEFAULT 'free' CHECK (payment_status IN ('free','paid')),
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (event_id, user_id)
);

-- Extra team members (the registering student is the team leader and lives in users).
CREATE TABLE IF NOT EXISTS team_members (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  event_id        INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  roll_no         TEXT NOT NULL COLLATE NOCASE,
  UNIQUE (event_id, roll_no)
);

CREATE TABLE IF NOT EXISTS winners (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id        INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL CHECK (position BETWEEN 1 AND 3),
  registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  published_at    TEXT NOT NULL,
  UNIQUE (event_id, position),
  UNIQUE (event_id, registration_id)
);

CREATE INDEX IF NOT EXISTS idx_events_start        ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_reg_event           ON registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_reg_user            ON registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_members_registration ON team_members(registration_id);
`;

/**
 * Opens (and migrates) the SQLite database.
 * Uses better-sqlite3 when installed, otherwise falls back to Node's built-in node:sqlite (Node >= 22.5).
 * Both expose the same prepare().run/get/all surface that this app relies on.
 */
function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });

  let db;
  let driver;
  try {
    const BetterSqlite3 = require('better-sqlite3');
    db = new BetterSqlite3(file);
    driver = 'better-sqlite3';
  } catch (err) {
    if (err.code !== 'MODULE_NOT_FOUND' && !/Could not locate the bindings file|was compiled against/.test(err.message)) {
      throw err;
    }
    try {
      const { DatabaseSync } = require('node:sqlite');
      db = new DatabaseSync(file);
      driver = 'node:sqlite';
    } catch {
      throw new Error(
        'No SQLite driver available. Run "npm install" (better-sqlite3) or use Node.js 22.5+ (built-in node:sqlite).',
      );
    }
  }

  db.exec('PRAGMA foreign_keys = ON;');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  db.driver = driver;
  return db;
}

/** Runs fn inside an immediate transaction. Rolls back if fn throws. */
function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* already rolled back */
    }
    throw err;
  }
}

module.exports = { openDatabase, transaction };
