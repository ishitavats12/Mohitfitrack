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
  workout_plan_id TEXT, diet_plan_id TEXT, notes TEXT, created_at INTEGER NOT NULL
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
  medical_notes TEXT, plan_id TEXT, plan_option_id TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', client_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS workout_plans(
  id TEXT PRIMARY KEY, name TEXT NOT NULL, is_template INTEGER NOT NULL DEFAULT 1
);
CRE
