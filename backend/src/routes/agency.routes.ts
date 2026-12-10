import { Router } from 'express'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { getSisaketGroundSensors } from '../services/guidanceService.js'
import { getGroundComparisonSnapshot } from '../services/groundReadingService.js'
import { getGistdaHourlySeries } from '../services/gistdaForecastService.js'
import {
  getHotspotsByScope,
  parseHotspotTimeWindow,
  type HotspotScope,
} from '../services/hotspotService.js'

export const agencyRouter = Router()

agencyRouter.use(requireAuth, requireRole('user'))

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
       ORDER BY acq_datetime DESC LIMIT 500`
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

type GistdaHourlyRange = '24h' | '48h' | '7d' | 'all'

function parseIsoHoursAgo(latestIso: string, hoursAgo: number): string {
  const m = latestIso.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/
  )
  if (!m) return ''
  const ms = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6])
  )
  return new Date(ms - hoursAgo * 3600 * 1000).toISOString()
}

agencyRouter.get('/gistda-hourly', (req, res) => {
  const rawLevel = String(req.query.level ?? 'province')
  const level: 'province' | 'amphoe' | 'tambon' =
    rawLevel === 'amphoe' || rawLevel === 'tambon' ? rawLevel : 'province'

  const rawRange = String(req.query.range ?? '48h')
  const range: GistdaHourlyRange =
    rawRange === '24h' || rawRange === '7d' || rawRange === 'all'
      ? rawRange
      : '48h'

  const defaultCode = String(SERVER_ENV.province.code)
  const requestedCode = String(req.query.areaCode ?? defaultCode).trim()
  const areaCode =
    level === 'province' ? defaultCode : requestedCode || defaultCode

  const db = getDb()

  const latestRow = db
    .prepare(
      `SELECT MAX(recorded_at) as max_dt, MIN(recorded_at) as min_dt, MAX(area_name_th) as area_name_th
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = ? AND area_code = ?`
    )
    .get(level, areaCode) as
    | { max_dt: string | null; min_dt: string | null; area_name_th: string | null }
    | undefined

  const latestRecordedAt = latestRow?.max_dt ?? null
  if (!latestRecordedAt) {
    res.json({
      source: 'gistda',
      level,
      areaCode,
      areaNameTh: '',
      range,
      latestRecordedAt: null,
      earliestRecordedAt: null,
      summary: {
        count: 0,
        latestPm25: null,
        latestAvg24h: null,
        minPm25: null,
        minAt: null,
        maxPm25: null,
        maxAt: null,
        avgPm25: null,
        exceedCount: 0,
      },
      points: [],
    })
    return
  }

  const hoursWindow =
    range === '24h' ? 24 : range === '48h' ? 48 : range === '7d' ? 168 : null
  const cutoffIso =
    hoursWindow !== null ? parseIsoHoursAgo(latestRecordedAt, hoursWindow) : ''

  const points = (
    cutoffIso
      ? db
          .prepare(
            `SELECT recorded_at as recordedAt,
                    ROUND(pm25, 2) as pm25,
                    ROUND(pm25_avg_24h, 2) as pm25Avg24h
             FROM pm25_snapshots
             WHERE source = 'gistda'
               AND level = ?
               AND area_code = ?
               AND recorded_at >= ?
             ORDER BY recorded_at ASC`
          )
          .all(level, areaCode, cutoffIso)
      : db
          .prepare(
            `SELECT recorded_at as recordedAt,
                    ROUND(pm25, 2) as pm25,
                    ROUND(pm25_avg_24h, 2) as pm25Avg24h
             FROM pm25_snapshots
             WHERE source = 'gistda'
               AND level = ?
               AND area_code = ?
             ORDER BY recorded_at ASC
             LIMIT 2160`
          )
          .all(level, areaCode)
  ) as Array<{ recordedAt: string; pm25: number; pm25Avg24h: number }>

  let minPoint = points[0] ?? null
  let maxPoint = points[0] ?? null
  let sum = 0
  let exceedCount = 0

  for (const pt of points) {
    sum += pt.pm25
    if (pt.pm25 > 37.5) exceedCount += 1
    if (minPoint && pt.pm25 < minPoint.pm25) minPoint = pt
    if (maxPoint && pt.pm25 > maxPoint.pm25) maxPoint = pt
  }

  const latestPoint = points[points.length - 1] ?? null

  res.json({
    source: 'gistda',
    level,
    areaCode,
    areaNameTh: latestRow?.area_name_th ?? '',
    range,
    latestRecordedAt,
    earliestRecordedAt: points[0]?.recordedAt ?? latestRow?.min_dt ?? null,
    summary: {
      count: points.length,
      latestPm25: latestPoint ? latestPoint.pm25 : null,
      latestAvg24h: latestPoint ? latestPoint.pm25Avg24h : null,
      minPm25: minPoint ? minPoint.pm25 : null,
      minAt: minPoint ? minPoint.recordedAt : null,
      maxPm25: maxPoint ? maxPoint.pm25 : null,
      maxAt: maxPoint ? maxPoint.recordedAt : null,
      avgPm25:
        points.length > 0 ? Math.round((sum / points.length) * 100) / 100 : null,
      exceedCount,
    },
    points,
  })
})

agencyRouter.get('/gistda-map-hours', (req, res) => {
  const rawRange = String(req.query.range ?? '48h')
  const range: GistdaHourlyRange =
    rawRange === '24h' || rawRange === '7d' || rawRange === 'all'
      ? rawRange
      : '48h'

  const db = getDb()
  const latestRow = db
    .prepare(
      `SELECT MAX(recorded_at) as max_dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe'`
    )
    .get() as { max_dt: string | null } | undefined

  const latestRecordedAt = latestRow?.max_dt ?? null
  if (!latestRecordedAt) {
    res.json({ source: 'gistda', range, hours: [] })
    return
  }

  const hoursWindow =
    range === '24h' ? 24 : range === '48h' ? 48 : range === '7d' ? 168 : null
  const cutoffIso =
    hoursWindow !== null ? parseIsoHoursAgo(latestRecordedAt, hoursWindow) : ''

  const pvCode = String(SERVER_ENV.province.code)
  const rows = (
    cutoffIso
      ? db
          .prepare(
            `SELECT a.recorded_at as recordedAt,
                    ROUND(COALESCE(p.pm25, AVG(a.pm25)), 2) as pm25,
                    ROUND(COALESCE(p.pm25_avg_24h, AVG(a.pm25_avg_24h)), 2) as pm25Avg24h,
                    COUNT(a.id) as amphoeCount
             FROM pm25_snapshots a
             LEFT JOIN pm25_snapshots p
               ON p.source = 'gistda'
              AND p.level = 'province'
              AND p.area_code = ?
              AND p.recorded_at = a.recorded_at
             WHERE a.source = 'gistda'
               AND a.level = 'amphoe'
               AND a.recorded_at >= ?
             GROUP BY a.recorded_at
             ORDER BY a.recorded_at ASC`
          )
          .all(pvCode, cutoffIso)
      : db
          .prepare(
            `SELECT a.recorded_at as recordedAt,
                    ROUND(COALESCE(p.pm25, AVG(a.pm25)), 2) as pm25,
                    ROUND(COALESCE(p.pm25_avg_24h, AVG(a.pm25_avg_24h)), 2) as pm25Avg24h,
                    COUNT(a.id) as amphoeCount
             FROM pm25_snapshots a
             LEFT JOIN pm25_snapshots p
               ON p.source = 'gistda'
              AND p.level = 'province'
              AND p.area_code = ?
              AND p.recorded_at = a.recorded_at
             WHERE a.source = 'gistda'
               AND a.level = 'amphoe'
             GROUP BY a.recorded_at
             ORDER BY a.recorded_at ASC
             LIMIT 2160`
          )
          .all(pvCode)
  ) as Array<{
    recordedAt: string
    pm25: number
    pm25Avg24h: number
    amphoeCount: number
  }>

  res.json({
    source: 'gistda',
    range,
    latestRecordedAt,
    hours: rows,
  })
})

agencyRouter.get('/gistda-map-snapshot', (req, res) => {
  const db = getDb()
  const requestedDt = String(req.query.recordedAt ?? '').trim()

  let targetDt = requestedDt
  if (!targetDt) {
    const latest = db
      .prepare(
        `SELECT MAX(recorded_at) as dt FROM pm25_snapshots WHERE source = 'gistda' AND level = 'amphoe'`
      )
      .get() as { dt: string | null }
    targetDt = latest.dt ?? ''
  }

  if (!targetDt) {
    res.status(404).json({ error: 'ยังไม่มีข้อมูลแผนที่รายชั่วโมงของ GISTDA ในฐานข้อมูล' })
    return
  }

  const provinceRow = db
    .prepare(
      `SELECT CAST(area_code AS INTEGER) as pv_idn, area_name_th as pv_tn, area_name_en as pv_en,
              pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'province' AND area_code = ? AND recorded_at = ?
       LIMIT 1`
    )
    .get(String(SERVER_ENV.province.code), targetDt)

  const amphoes = db
    .prepare(
      `SELECT CAST(area_code AS INTEGER) as ap_idn, area_name_th as ap_tn, area_name_en as ap_en,
              pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe' AND recorded_at = ?
       ORDER BY CAST(area_code AS INTEGER)`
    )
    .all(targetDt) as Array<{
    ap_idn: number
    ap_tn: string
    ap_en: string
    pm25: number
    pm25Avg24hr: number
    dt: string
  }>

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
       WHERE t.source = 'gistda' AND t.level = 'tambon' AND t.recorded_at = ?
       ORDER BY CAST(t.area_code AS INTEGER)`
    )
    .all(targetDt) as Array<{
    tb_idn: number
    tb_tn: string
    tb_en: string
    ap_idn: number
    ap_tn: string
    ap_en: string
    pm25: number
    pm25Avg24hr: number
    dt: string
  }>

  if (amphoes.length === 0 && tambons.length === 0) {
    res.status(404).json({ error: 'ไม่พบข้อมูล GISTDA ในชั่วโมงที่เลือก' })
    return
  }

  let minAmphoe = amphoes[0] ?? null
  let maxAmphoe = amphoes[0] ?? null
  let sum = 0
  let exceedAmphoeCount = 0
  for (const a of amphoes) {
    sum += a.pm25
    if (a.pm25 > 37.5) exceedAmphoeCount += 1
    if (minAmphoe && a.pm25 < minAmphoe.pm25) minAmphoe = a
    if (maxAmphoe && a.pm25 > maxAmphoe.pm25) maxAmphoe = a
  }

  let exceedTambonCount = 0
  for (const t of tambons) {
    if (t.pm25 > 37.5) exceedTambonCount += 1
  }

  res.json({
    source: 'gistda',
    recordedAt: targetDt,
    province: provinceRow ?? null,
    amphoes,
    tambons,
    summary: {
      amphoeCount: amphoes.length,
      tambonCount: tambons.length,
      avgPm25:
        amphoes.length > 0 ? Math.round((sum / amphoes.length) * 100) / 100 : null,
      minPm25: minAmphoe ? Math.round(minAmphoe.pm25 * 100) / 100 : null,
      minNameTh: minAmphoe ? minAmphoe.ap_tn : '',
      maxPm25: maxAmphoe ? Math.round(maxAmphoe.pm25 * 100) / 100 : null,
      maxNameTh: maxAmphoe ? maxAmphoe.ap_tn : '',
      exceedAmphoeCount,
      exceedTambonCount,
    },
  })
})

agencyRouter.get('/gistda-forecast', async (req, res) => {
  const rawLevel = String(req.query.level ?? 'province')
  const level: 'province' | 'amphoe' | 'tambon' =
    rawLevel === 'amphoe' || rawLevel === 'tambon' ? rawLevel : 'province'
  const defaultCode = String(SERVER_ENV.province.code)
  const areaCode =
    level === 'province'
      ? defaultCode
      : String(req.query.areaCode ?? defaultCode).trim() || defaultCode

  try {
    const series = await getGistdaHourlySeries(level, areaCode)
    res.json({
      source: series.source,
      level,
      areaCode,
      currentPm25: series.currentPm25,
      currentTime: series.currentTime,
      hourly: series.hourly,
    })
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? `ไม่สามารถโหลดข้อมูลพยากรณ์ GISTDA ได้ (${err.message})`
          : 'ไม่สามารถโหลดข้อมูลพยากรณ์ GISTDA ได้',
    })
  }
})

agencyRouter.get('/hotspots', async (req, res) => {
  const rawScope = String(req.query.scope ?? 'sisaket')
  const scope: HotspotScope =
    rawScope === 'thailand' || rawScope === 'world' ? rawScope : 'sisaket'
  const timeWindow = parseHotspotTimeWindow(req.query.window)
  const page = Number(req.query.page ?? 1)
  const limit = Number(req.query.limit ?? 20)

  try {
    const payload = await getHotspotsByScope(scope, page, limit, timeWindow)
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
