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
  height_cm REAL, weight_kg REAL, goal TEXT, diet_type TEXT,
  membership_status TEXT NOT NULL DEFAULT 'INACTIVE',
  plan_id TEXT, plan_option_id TEXT, start_date TEXT, end_date TEXT,
  workout_plan_id TEXT, diet_plan_id TEXT, notes TEXT, allergies TEXT,
  target_weight_kg REAL, activity_level TEXT, cuisine TEXT, dislikes TEXT,
  meals_per_day INTEGER, cooking_pref TEXT, budget TEXT,
  calorie_target INTEGER, protein_target INTEGER, carbs_target INTEGER, fat_target INTEGER,
  created_at INTEGER NOT NULL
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
  target_weight_kg REAL, activity_level TEXT, cuisine TEXT, dislikes TEXT,
  meals_per_day INTEGER, cooking_pref TEXT, budget TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', client_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_template INTEGER NOT NULL DEFAULT 1,
  client_id TEXT, source_template_id TEXT, created_at INTEGER, updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS workout_days(
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, day_index INTEGER NOT NULL, label TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_items(
  id TEXT PRIMARY KEY, day_id TEXT NOT NULL, sort INTEGER DEFAULT 0,
  exercise_name TEXT NOT NULL, target TEXT, sets INTEGER, reps TEXT,
  rest_seconds INTEGER, instructions TEXT, image_url TEXT,
  exercise_id TEXT, form_control TEXT, video_url TEXT
);
-- Searchable exercise library (section 10 of the platform spec): a catalog
-- of exercises trainers can reuse across workouts, independent of any one
-- workout_item instance (which can still carry its own overrides).
CREATE TABLE IF NOT EXISTS exercises(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT, target TEXT,
  equipment TEXT, difficulty TEXT, instructions TEXT, form_tips TEXT,
  common_mistakes TEXT, image_url TEXT, video_url TEXT, trainer_notes TEXT,
  created_at INTEGER
);
-- Completion history is stored as a snapshot (exercise name/sets/reps at
-- the time it was done) rather than a bare FK to workout_items, so that
-- editing or replacing an exercise later never rewrites past history.
CREATE TABLE IF NOT EXISTS workout_completions(
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, plan_id TEXT NOT NULL,
  day_id TEXT NOT NULL, item_id TEXT, exercise_name TEXT NOT NULL,
  sets INTEGER, reps TEXT, date TEXT NOT NULL, completed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS diet_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_template INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS diet_days(
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, day_index INTEGER NOT NULL, label TEXT NOT NULL, guideline TEXT,
  calories_target INTEGER, protein_target INTEGER, carbs_target INTEGER, fat_target INTEGER
);
CREATE TABLE IF NOT EXISTS meals(
  id TEXT PRIMARY KEY, day_id TEXT NOT NULL, sort INTEGER DEFAULT 0,
  meal_name TEXT NOT NULL, items_text TEXT NOT NULL, note TEXT,
  calories INTEGER, protein_g INTEGER, carbs_g INTEGER, fat_g INTEGER
);
CREATE TABLE IF NOT EXISTS bmi_records(
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, date TEXT NOT NULL,
  height_cm REAL NOT NULL, weight_kg REAL NOT NULL, bmi REAL NOT NULL, category TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings(
  k TEXT PRIMARY KEY, v TEXT NOT NULL
);
-- One-on-one coaching sessions (online or in-person), booked by the
-- client and confirmed by the trainer — separate from the weekly
-- workout/diet plans.
CREATE TABLE IF NOT EXISTS coaching_sessions(
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, type TEXT NOT NULL,
  requested_date TEXT NOT NULL, requested_time TEXT NOT NULL, duration_minutes INTEGER DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'REQUESTED',
  confirmed_date TEXT, confirmed_time TEXT, location_or_link TEXT,
  client_note TEXT, trainer_note TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER
);
-- Homepage photos uploaded by the trainer (slot: hero | trainer | gallery).
-- Stored as data: URLs and served at /media/site/:id, so /api/public stays small.
CREATE TABLE IF NOT EXISTS site_images(
  id TEXT PRIMARY KEY, slot TEXT NOT NULL, image_url TEXT NOT NULL,
  caption TEXT, sort INTEGER DEFAULT 0, created_at INTEGER NOT NULL
);
-- Genuine client reviews only — written by a real logged-in client about
-- their own experience, held as PENDING until the trainer moderates it.
-- Nothing here is ever seeded or fabricated.
CREATE TABLE IF NOT EXISTS reviews(
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, rating INTEGER NOT NULL,
  text TEXT, goal TEXT, coaching_experience TEXT, display_name TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at INTEGER NOT NULL, updated_at INTEGER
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
ensureColumn('meals', 'image_url', 'TEXT');
ensureColumn('diet_plans', 'source_template_id', 'TEXT');
ensureColumn('diet_plans', 'client_id', 'TEXT');
ensureColumn('workout_items', 'image_url', 'TEXT');
ensureColumn('clients', 'weight_kg', 'REAL');
ensureColumn('clients', 'target_weight_kg', 'REAL');
ensureColumn('clients', 'activity_level', 'TEXT');
ensureColumn('clients', 'cuisine', 'TEXT');
ensureColumn('clients', 'dislikes', 'TEXT');
ensureColumn('clients', 'meals_per_day', 'INTEGER');
ensureColumn('clients', 'cooking_pref', 'TEXT');
ensureColumn('clients', 'budget', 'TEXT');
ensureColumn('clients', 'calorie_target', 'INTEGER');
ensureColumn('clients', 'protein_target', 'INTEGER');
ensureColumn('clients', 'carbs_target', 'INTEGER');
ensureColumn('clients', 'fat_target', 'INTEGER');
ensureColumn('subscription_requests', 'target_weight_kg', 'REAL');
ensureColumn('subscription_requests', 'activity_level', 'TEXT');
ensureColumn('subscription_requests', 'cuisine', 'TEXT');
ensureColumn('subscription_requests', 'dislikes', 'TEXT');
ensureColumn('subscription_requests', 'meals_per_day', 'INTEGER');
ensureColumn('subscription_requests', 'cooking_pref', 'TEXT');
ensureColumn('subscription_requests', 'budget', 'TEXT');
ensureColumn('diet_days', 'calories_target', 'INTEGER');
ensureColumn('diet_days', 'protein_target', 'INTEGER');
ensureColumn('diet_days', 'carbs_target', 'INTEGER');
ensureColumn('diet_days', 'fat_target', 'INTEGER');
ensureColumn('meals', 'calories', 'INTEGER');
ensureColumn('meals', 'protein_g', 'INTEGER');
ensureColumn('meals', 'carbs_g', 'INTEGER');
ensureColumn('meals', 'fat_g', 'INTEGER');
ensureColumn('workout_plans', 'client_id', 'TEXT');
ensureColumn('workout_plans', 'source_template_id', 'TEXT');
ensureColumn('workout_plans', 'created_at', 'INTEGER');
ensureColumn('workout_plans', 'updated_at', 'INTEGER');
ensureColumn('workout_items', 'exercise_id', 'TEXT');
ensureColumn('workout_items', 'form_control', 'TEXT');
ensureColumn('workout_items', 'video_url', 'TEXT');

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
