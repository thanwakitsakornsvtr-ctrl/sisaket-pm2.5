import { Router } from 'express'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { getSisaketGroundSensors } from '../services/guidanceService.js'
import { getGroundComparisonSnapshot } from '../services/groundReadingService.js'
import {
  getHotspotsByScope,
  type HotspotScope,
} from '../services/hotspotService.js'

export const agencyRouter = Router()

agencyRouter.use(requireAuth, requireRole('user', 'admin'))

agencyRouter.get('/dashboard', async (_req, res) => {
  const db = getDb()

  const latestRecordedAtRow = db
    .prepare(
      `SELECT MAX(recorded_at) as dt FROM pm25_snapshots WHERE source = 'gistda'`
    )
    .get() as { dt: string | null }
  const latestDt = latestRecordedAtRow.dt ?? ''

  const provinceRow = db
    .prepare(
      `SELECT area_code as pv_idn, area_name_th as pv_tn, area_name_en as pv_en, pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'province' AND area_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(String(SERVER_ENV.province.code))

  const amphoes = db
    .prepare(
      `SELECT CAST(area_code AS INTEGER) as ap_idn, area_name_th as ap_tn, area_name_en as ap_en, pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe' AND recorded_at = (
         SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = 'amphoe'
       )
       ORDER BY CAST(area_code AS INTEGER)`
    )
    .all()

  const tambons = db
    .prepare(
      `SELECT CAST(t.area_code AS INTEGER) as tb_idn, t.area_name_th as tb_tn, t.area_name_en as tb_en,
              CAST(t.parent_code AS INTEGER) as ap_idn,
              COALESCE(a.area_name_th, '') as ap_tn,
              COALESCE(a.area_name_en, '') as ap_en,
              t.pm25, t.pm25_avg_24h as pm25Avg24hr, t.recorded_at as dt
       FROM pm25_snapshots t
       LEFT JOIN pm25_snapshots a
         ON a.source = 'gistda' AND a.level = 'amphoe' AND a.area_code = t.parent_code AND a.recorded_at = t.recorded_at
       WHERE t.source = 'gistda' AND t.level = 'tambon' AND t.recorded_at = (
         SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = 'tambon'
       )
       ORDER BY CAST(t.area_code AS INTEGER)`
    )
    .all()

  const windVectors = db
    .prepare(
      `SELECT amphoe_code, amphoe_name_th, lat, lng, wind_speed_10m, wind_direction_10m, temperature_2m, recorded_at
       FROM wind_snapshots
       WHERE recorded_at = (SELECT MAX(recorded_at) FROM wind_snapshots)
       ORDER BY amphoe_code`
    )
    .all()

  const hotspots = db
    .prepare(
      `SELECT id, acq_date, acq_time, acq_datetime, lat, lng, confidence, frp, satellite, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th
       FROM hotspot_events
       ORDER BY acq_datetime DESC LIMIT 200`
    )
    .all()

  const activeAlerts = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM alert_logs WHERE acknowledged_at IS NULL`
    )
    .get() as { cnt: number }

  const totalSnapshotsCount = db
    .prepare(`SELECT COUNT(DISTINCT recorded_at) as hours FROM pm25_snapshots WHERE source = 'gistda'`)
    .get() as { hours: number }

  const groundComparison = await getGroundComparisonSnapshot().catch(() => null)

  res.json({
    recordedAt: latestDt,
    province: provinceRow,
    amphoes,
    tambons,
    groundSensors: getSisaketGroundSensors(),
    groundComparison,
    windVectors,
    hotspots,
    hotspotConfig: {
      configured: Boolean(SERVER_ENV.nasaFirms.mapKey),
      source: SERVER_ENV.nasaFirms.source,
      bbox: SERVER_ENV.nasaFirms.bbox,
    },
    activeAlertCount: activeAlerts.cnt,
    storedHoursCount: totalSnapshotsCount.hours,
  })
})

agencyRouter.get('/history', (req, res) => {
  const areaCode = String(req.query.areaCode ?? SERVER_ENV.province.code)
  const range = String(req.query.range ?? '7d')
  const db = getDb()

  if (range === '24h') {
    const rows = db
      .prepare(
        `SELECT recorded_at as bucket, pm25 as avg_pm25, pm25 as max_pm25, pm25 as min_pm25, source
         FROM pm25_snapshots
         WHERE area_code = ?
         ORDER BY recorded_at DESC LIMIT 48`
      )
      .all(areaCode)
    res.json({ areaCode, range, points: rows.reverse() })
    return
  }

  const days = range === '30d' ? 30 : 7
  const gistdaDaily = db
    .prepare(
      `SELECT substr(recorded_at, 1, 10) as bucket,
              ROUND(AVG(pm25), 2) as avg_pm25,
              ROUND(MAX(pm25), 2) as max_pm25,
              ROUND(MIN(pm25), 2) as min_pm25,
              COUNT(*) as samples
       FROM pm25_snapshots
       WHERE source = 'gistda' AND area_code = ?
         AND date(substr(recorded_at, 1, 10)) >= date('now', ?)
       GROUP BY substr(recorded_at, 1, 10)
       ORDER BY bucket ASC`
    )
    .all(areaCode, `-${days} days`)

  const monthlySummary = db
    .prepare(
      `SELECT substr(recorded_at, 1, 7) as month,
              ROUND(AVG(pm25), 2) as avg_pm25,
              ROUND(MAX(pm25), 2) as max_pm25,
              COUNT(*) as samples
       FROM pm25_snapshots
       WHERE source = 'gistda' AND area_code = ?
       GROUP BY substr(recorded_at, 1, 7)
       ORDER BY month ASC`
    )
    .all(areaCode)

  res.json({
    areaCode,
    range,
    daily: gistdaDaily,
    monthly: monthlySummary,
  })
})

agencyRouter.get('/hotspots', async (req, res) => {
  const rawScope = String(req.query.scope ?? 'sisaket')
  const scope: HotspotScope =
    rawScope === 'thailand' || rawScope === 'world' ? rawScope : 'sisaket'
  const page = Number(req.query.page ?? 1)
  const limit = Number(req.query.limit ?? 20)

  try {
    const payload = await getHotspotsByScope(scope, page, limit)
    res.json(payload)
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? `ไม่สามารถดึงข้อมูลจุดความร้อนจาก NASA FIRMS ได้ (${err.message})`
          : 'ไม่สามารถดึงข้อมูลจุดความร้อนจาก NASA FIRMS ได้',
    })
  }
})

agencyRouter.get('/watchlist', (_req, res) => {
  const db = getDb()
  const rules = db
    .prepare(
      `SELECT w.*, u.username as created_by
       FROM watchlist_rules w
       JOIN users u ON u.id = w.user_id
       ORDER BY w.created_at DESC`
    )
    .all()

  const alerts = db
    .prepare(
      `SELECT a.*, w.threshold_pm25, u.username as ack_username
       FROM alert_logs a
       JOIN watchlist_rules w ON w.id = a.rule_id
       LEFT JOIN users u ON u.id = a.acknowledged_by
       ORDER BY a.triggered_at DESC LIMIT 50`
    )
    .all()

  res.json({ rules, alerts })
})

agencyRouter.post('/watchlist', (req, res) => {
  const { areaLevel, areaCode, areaNameTh, thresholdPm25, consecutiveHours } =
    req.body as {
      areaLevel?: 'province' | 'amphoe' | 'tambon'
      areaCode?: string
      areaNameTh?: string
      thresholdPm25?: number
      consecutiveHours?: number
    }

  if (!areaLevel || !areaCode || !areaNameTh) {
    res.status(400).json({ error: 'กรุณาระบุพื้นที่สำหรับเฝ้าระวัง' })
    return
  }

  const threshold = Number(thresholdPm25 ?? 37.5)
  const hours = Math.max(1, Number(consecutiveHours ?? 1))
  const db = getDb()

  const result = db
    .prepare(
      `INSERT INTO watchlist_rules (user_id, area_level, area_code, area_name_th, threshold_pm25, consecutive_hours)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(req.user!.id, areaLevel, String(areaCode), areaNameTh, threshold, hours)

  // Immediate check against latest snapshot
  const latest = db
    .prepare(
      `SELECT pm25, recorded_at FROM pm25_snapshots
       WHERE source = 'gistda' AND level = ? AND area_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(areaLevel, String(areaCode)) as
    | { pm25: number; recorded_at: string }
    | undefined

  if (latest && latest.pm25 >= threshold) {
    db.prepare(
      `INSERT OR IGNORE INTO alert_logs (rule_id, area_code, area_name_th, pm25, triggered_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      Number(result.lastInsertRowid),
      String(areaCode),
      areaNameTh,
      latest.pm25,
      latest.recorded_at
    )
  }

  res.status(201).json({ id: Number(result.lastInsertRowid) })
})

agencyRouter.delete('/watchlist/:id', (req, res) => {
  const id = Number(req.params.id)
  const db = getDb()
  db.prepare('DELETE FROM watchlist_rules WHERE id = ?').run(id)
  res.json({ ok: true })
})

agencyRouter.post('/alerts/:id/ack', (req, res) => {
  const id = Number(req.params.id)
  const db = getDb()
  db.prepare(
    `UPDATE alert_logs
     SET acknowledged_by = ?, acknowledged_at = datetime('now')
     WHERE id = ?`
  ).run(req.user!.id, id)
  res.json({ ok: true })
})

agencyRouter.get('/export/csv', (req, res) => {
  const level = req.query.level === 'tambon' ? 'tambon' : 'amphoe'
  const db = getDb()
  const sensors = getSisaketGroundSensors()

  const rows = db
    .prepare(
      `SELECT p.area_code, p.area_name_th, p.parent_code, COALESCE(a.area_name_th, '') as amphoe_name,
              p.pm25, p.pm25_avg_24h, p.recorded_at
       FROM pm25_snapshots p
       LEFT JOIN pm25_snapshots a
         ON a.source = 'gistda' AND a.level = 'amphoe' AND a.area_code = p.parent_code AND a.recorded_at = p.recorded_at
       WHERE p.source = 'gistda' AND p.level = ?
         AND p.recorded_at = (SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = ?)
       ORDER BY p.pm25 DESC`
    )
    .all(level, level) as Array<{
    area_code: string
    area_name_th: string
    parent_code: string
    amphoe_name: string
    pm25: number
    pm25_avg_24h: number
    recorded_at: string
  }>

  const aqiLabel = (v: number) => {
    if (v <= 15) return 'ดีมาก'
    if (v <= 25) return 'ดี'
    if (v <= 37.5) return 'ปานกลาง'
    if (v <= 75) return 'เริ่มมีผลกระทบ'
    return 'มีผลกระทบต่อสุขภาพ'
  }

  const header = [
    'รหัสพื้นที่',
    'ระดับ',
    'ชื่อพื้นที่',
    'อำเภอ',
    'PM2.5_ล่าสุด(µg/m³)',
    'เฉลี่ย_24ชม(µg/m³)',
    'เกณฑ์คุณภาพอากาศ',
    'จำนวนจุดวัดพื้นดิน',
    'เวลาข้อมูล(UTC)',
  ].join(',')

  const lines = rows.map((r) => {
    const sensorCount = sensors.filter((s) =>
      level === 'amphoe'
        ? String(s.amphoeCode) === r.area_code
        : String(s.tambonCode) === r.area_code
    ).length
    const ampCol = level === 'amphoe' ? r.area_name_th : r.amphoe_name
    return [
      r.area_code,
      level === 'amphoe' ? 'อำเภอ' : 'ตำบล',
      `"${r.area_name_th}"`,
      `"${ampCol}"`,
      r.pm25.toFixed(2),
      r.pm25_avg_24h.toFixed(2),
      `"${aqiLabel(r.pm25)}"`,
      sensorCount,
      r.recorded_at,
    ].join(',')
  })

  // UTF-8 BOM so Thai characters open properly in Excel
  const csv = '\uFEFF' + [header, ...lines].join('\r\n')
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="sisaket-pm25-${level}-${new Date().toISOString().slice(0, 10)}.csv"`
  )
  res.send(csv)
})
