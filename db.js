'use strict';
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'mohitfitrack.sqlite'));
db.exec('PRAGMA journal_mode=WAL;');
db.exec('PRAGMA foreign_keys=ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY, mobile TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL, name TEXT NOT NULL, email TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS clients(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, dob TEXT, gender TEXT,
  height_cm REAL, goal TEXT, diet_type TEXT,
  membership_status TEXT NOT NULL DEFAULT 'INACTIVE',
  plan_id TEXT, plan_option_id TEXT, start_date TEXT, end_date TEXT,
  workout_plan_id TEXT, diet_plan_id TEXT, notes TEXT, allergies TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS membership_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT, sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS plan_options(
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, duration_label TEXT NOT NULL,
  duration_days INTEGER NOT NULL, price REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS subscription_requests(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, mobile TEXT NOT NULL, email TEXT,
  age INTEGER, gender TEXT, height_cm REAL, weight_kg REAL, goal TEXT, diet_type TEXT,
  medical_notes TEXT, allergies TEXT, plan_id TEXT, plan_option_id TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', client_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_template INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS workout_days(
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, day_index INTEGER NOT NULL, label TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_items(
  id TEXT PRIMARY KEY, day_id TEXT NOT NULL, sort INTEGER DEFAULT 0,
  exercise_name TEXT NOT NULL, target TEXT, sets INTEGER, reps TEXT,
  rest_seconds INTEGER, instructions TEXT, image_url TEXT
);
CREATE TABLE IF NOT EXISTS diet_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_template INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS diet_days(
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, day_index INTEGER NOT NULL, label TEXT NOT NULL, guideline TEXT
);
CREATE TABLE IF NOT EXISTS meals(
  id TEXT PRIMARY KEY, day_id TEXT NOT NULL, sort INTEGER DEFAULT 0,
  meal_name TEXT NOT NULL, items_text TEXT NOT NULL, note TEXT
);
CREATE TABLE IF NOT EXISTS bmi_records(
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, date TEXT NOT NULL,
  height_cm REAL NOT NULL, weight_kg REAL NOT NULL, bmi REAL NOT NULL, category TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings(
  k TEXT PRIMARY KEY, v TEXT NOT NULL
);
`);

// Migrations: add columns introduced after the initial deploy, without
// touching existing rows or requiring the database to be wiped.
function ensureColumn(table, column, type) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}
ensureColumn('subscription_requests', 'allergies', 'TEXT');
ensureColumn('clients', 'allergies', 'TEXT');
ensureColumn('workout_items', 'image_url', 'TEXT');

function nid() { return crypto.randomBytes(9).toString('base64url'); }
function now() { return Date.now(); }
function q(sql, ...params) { return db.prepare(sql).all(...params); }
function q1(sql, ...params) { return db.prepare(sql).get(...params); }
function run(sql, ...params) { return db.prepare(sql).run(...params); }

function kvGet(k, def) {
  const r = q1('SELECT v FROM settings WHERE k=?', k);
  return r ? JSON.parse(r.v) : def;
}
function kvSet(k, v) {
  run('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v));
}

module.exports = { db, nid, now, q, q1, run, kvGet, kvSet, DATA_DIR };
