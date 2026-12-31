'use strict';
/* North Line admin — SQLite layer (node:sqlite, zero deps) */
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'northline.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

db.exec(`
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  address TEXT,
  service TEXT,
  preferred_date TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  source TEXT DEFAULT 'web',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotes (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  service TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quote_items (
  id INTEGER PRIMARY KEY,
  quote_id INTEGER NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  qty REAL DEFAULT 1,
  unit TEXT DEFAULT 'ea',
  unit_price REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  quote_id INTEGER REFERENCES quotes(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  address TEXT,
  scheduled_date TEXT,
  end_date TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  created_at TEXT DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
`);

const getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
const setSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');

/* Default price book — per-foot / per-unit rates, editable in admin */
const DEFAULTS = {
  price_cedar_ft: '28',
  price_pt_ft: '24',
  price_vinyl_ft: '38',
  price_chainlink_ft: '18',
  price_aluminum_ft: '45',
  price_gate_each: '350',
  price_removal_ft: '4',
  business_name: 'North Line Property Services',
  business_phone: '+16167308315',
};

for (const [k, v] of Object.entries(DEFAULTS)) {
  if (!getSetting.get(k)) setSetting.run(k, v);
}

module.exports = {
  db,
  getSetting: k => { const r = getSetting.get(k); return r ? r.value : null; },
  setSetting: (k, v) => setSetting.run(k, String(v)),
  priceBook: () => ({
    cedar_ft: +getSetting.get('price_cedar_ft').value,
    pt_ft: +getSetting.get('price_pt_ft').value,
    vinyl_ft: +getSetting.get('price_vinyl_ft').value,
    chainlink_ft: +getSetting.get('price_chainlink_ft').value,
    aluminum_ft: +getSetting.get('price_aluminum_ft').value,
    gate_each: +getSetting.get('price_gate_each').value,
    removal_ft: +getSetting.get('price_removal_ft').value,
  }),
};
