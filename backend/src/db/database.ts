import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { SERVER_ENV } from '../config/env.js'

let dbInstance: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance

  fs.mkdirSync(path.dirname(SERVER_ENV.dbPath), { recursive: true })
  const db = new DatabaseSync(SERVER_ENV.dbPath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')

  initSchema(db)
  dbInstance = db
  return db
}

export function closeDb() {
  if (!dbInstance) return
  try {
    dbInstance.exec('PRAGMA wal_checkpoint(TRUNCATE);')
  } catch {
    // ignore checkpoint errors on shutdown
  }
  try {
    dbInstance.close()
  } catch {
    // ignore close errors on shutdown
  }
  dbInstance = null
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
      full_name TEXT NOT NULL,
      organization TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pm25_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recorded_at TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('gistda', 'open_meteo')),
      level TEXT NOT NULL CHECK(level IN ('province', 'amphoe', 'tambon')),
      area_code TEXT NOT NULL,
      area_name_th TEXT NOT NULL,
      area_name_en TEXT NOT NULL DEFAULT '',
      parent_code TEXT NOT NULL DEFAULT '',
      pm25 REAL NOT NULL,
      pm25_avg_24h REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(recorded_at, source, level, area_code)
    );

    CREATE INDEX IF NOT EXISTS idx_pm25_lookup
      ON pm25_snapshots(source, level, area_code, recorded_at DESC);

    CREATE INDEX IF NOT EXISTS idx_pm25_recorded
      ON pm25_snapshots(recorded_at DESC, level);

    CREATE TABLE IF NOT EXISTS wind_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recorded_at TEXT NOT NULL,
      amphoe_code TEXT NOT NULL,
      amphoe_name_th TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      wind_speed_10m REAL NOT NULL,
      wind_direction_10m REAL NOT NULL,
      temperature_2m REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(recorded_at, amphoe_code)
    );

    CREATE TABLE IF NOT EXISTS hotspot_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      acq_date TEXT NOT NULL,
      acq_time TEXT NOT NULL,
      acq_datetime TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      confidence TEXT NOT NULL DEFAULT '',
      frp REAL,
      satellite TEXT NOT NULL DEFAULT '',
      amphoe_code TEXT NOT NULL DEFAULT '',
      amphoe_name_th TEXT NOT NULL DEFAULT '',
      tambon_code TEXT NOT NULL DEFAULT '',
      tambon_name_th TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'nasa_firms',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(acq_date, acq_time, lat, lng, satellite)
    );

    CREATE TABLE IF NOT EXISTS watchlist_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      area_level TEXT NOT NULL CHECK(area_level IN ('province', 'amphoe', 'tambon')),
      area_code TEXT NOT NULL,
      area_name_th TEXT NOT NULL,
      threshold_pm25 REAL NOT NULL DEFAULT 37.5,
      consecutive_hours INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alert_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_id INTEGER NOT NULL,
      area_code TEXT NOT NULL,
      area_name_th TEXT NOT NULL,
      pm25 REAL NOT NULL,
      triggered_at TEXT NOT NULL,
      acknowledged_by INTEGER,
      acknowledged_at TEXT,
      UNIQUE(rule_id, triggered_at),
      FOREIGN KEY (rule_id) REFERENCES watchlist_rules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS collector_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL,
      status TEXT NOT NULL,
      pm25_rows INTEGER NOT NULL DEFAULT 0,
      wind_rows INTEGER NOT NULL DEFAULT 0,
      hotspot_rows INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS poi_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query_key TEXT NOT NULL,
      name_th TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'poi',
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      amphoe_code TEXT NOT NULL,
      amphoe_name_th TEXT NOT NULL,
      tambon_code TEXT NOT NULL DEFAULT '',
      tambon_name_th TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(name_th, lat, lng)
    );

    CREATE TABLE IF NOT EXISTS ground_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recorded_at TEXT NOT NULL,
      network TEXT NOT NULL CHECK(network IN ('air4thai', 'dustboy')),
      station_id TEXT NOT NULL,
      station_name_th TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      amphoe_code TEXT NOT NULL DEFAULT '',
      amphoe_name_th TEXT NOT NULL DEFAULT '',
      tambon_code TEXT NOT NULL DEFAULT '',
      tambon_name_th TEXT NOT NULL DEFAULT '',
      pm25 REAL,
      pm10 REAL,
      aqi INTEGER,
      o3 REAL,
      co REAL,
      no2 REAL,
      so2 REAL,
      raw_status TEXT NOT NULL DEFAULT 'ok',
      fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(recorded_at, network, station_id)
    );

    CREATE INDEX IF NOT EXISTS idx_ground_readings_lookup
      ON ground_readings(network, station_id, recorded_at DESC);

    CREATE TABLE IF NOT EXISTS pm25_forecasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL DEFAULT 'gistda',
      level TEXT NOT NULL CHECK(level IN ('province', 'amphoe', 'tambon')),
      area_code TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      target_dt TEXT NOT NULL,
      pm25 REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(source, level, area_code, target_dt)
    );

    CREATE INDEX IF NOT EXISTS idx_pm25_forecasts_lookup
      ON pm25_forecasts(source, level, area_code, target_dt ASC);

    CREATE TABLE IF NOT EXISTS app_metrics_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recorded_at TEXT NOT NULL,
      total_requests INTEGER NOT NULL DEFAULT 0,
      error_requests INTEGER NOT NULL DEFAULT 0,
      error_rate_pct REAL NOT NULL DEFAULT 0,
      avg_latency_ms REAL NOT NULL DEFAULT 0,
      p95_latency_ms REAL NOT NULL DEFAULT 0,
      event_loop_lag_ms REAL NOT NULL DEFAULT 0,
      cpu_pct REAL NOT NULL DEFAULT 0,
      ram_used_pct REAL NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_app_metrics_recorded
      ON app_metrics_snapshots(recorded_at DESC);
  `)
}
