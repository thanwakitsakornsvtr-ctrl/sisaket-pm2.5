import fs from 'node:fs'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import {
  getCentroid,
  loadSisaketGeo,
  locatePointInSisaket,
} from '../utils/geo.js'
import { getGroundComparisonSnapshot } from './groundReadingService.js'
import { collectProvinceAndAmphoeGistdaForecasts } from './gistdaForecastService.js'
import { fetchNasaCsvWithFallback } from './hotspotService.js'

interface GistdaProvinceRow {
  pv_idn: number
  pv_tn: string
  pv_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
}

interface GistdaAmphoeRow {
  ap_idn: number
  ap_tn: string
  ap_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
}

interface GistdaTambonRow {
  tb_idn: number
  tb_tn: string
  tb_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
  ap_idn?: number
}

function isValidPm(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`)
  return (await res.json()) as T
}

async function collectGistdaSnapshots(): Promise<{
  rowsInserted: number
  latestRecordedAt: string
  note: string
}> {
  const db = getDb()
  const pvCode = SERVER_ENV.province.code

  let province: GistdaProvinceRow | undefined
  let amphoes: GistdaAmphoeRow[] = []
  let tambons: Array<GistdaTambonRow & { ap_idn: number }> = []
  let sourceNote = 'live-gistda'

  try {
    const [provResp, ampResp] = await Promise.all([
      fetchJson<{ data?: GistdaProvinceRow[] }>(
        `${SERVER_ENV.gistda.baseUrl}/getPm25byProvince`
      ),
      fetchJson<{ data?: GistdaAmphoeRow[] }>(
        `${SERVER_ENV.gistda.baseUrl}/getPm25byAmphoe?pv_idn=${pvCode}`
      ),
    ])

    province = provResp.data?.find((p) => Number(p.pv_idn) === pvCode)
    amphoes = (ampResp.data ?? []).filter((a) => isValidPm(a.pm25))
    if (amphoes.length === 0) throw new Error('No valid amphoes from GISTDA')

    for (let i = 0; i < amphoes.length; i += SERVER_ENV.gistda.batchSize) {
      const batch = amphoes.slice(i, i + SERVER_ENV.gistda.batchSize)
      const chunks = await Promise.all(
        batch.map(async (a) => {
          const resp = await fetchJson<{ data?: GistdaTambonRow[] }>(
            `${SERVER_ENV.gistda.baseUrl}/getPm25byTambon?ap_idn=${a.ap_idn}`
          )
          return (resp.data ?? [])
            .filter((t) => isValidPm(t.pm25))
            .map((t) => ({ ...t, ap_idn: a.ap_idn }))
        })
      )
      tambons.push(...chunks.flat())
    }
  } catch (err) {
    sourceNote = `fallback(${err instanceof Error ? err.message : 'err'})`
    const snap = JSON.parse(
      fs.readFileSync(SERVER_ENV.gistda.snapshotFallbackPath, 'utf8')
    ) as {
      province: GistdaProvinceRow
      amphoes: GistdaAmphoeRow[]
      tambons: Array<GistdaTambonRow & { ap_idn: number }>
    }
    province = snap.province
    amphoes = snap.amphoes
    tambons = snap.tambons
  }

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO pm25_snapshots
      (recorded_at, source, level, area_code, area_name_th, area_name_en, parent_code, pm25, pm25_avg_24h)
    VALUES (?, 'gistda', ?, ?, ?, ?, ?, ?, ?)
  `)

  let inserted = 0
  let latestRecordedAt = province?.dt || amphoes[0]?.dt || new Date().toISOString()

  db.exec('BEGIN')
  try {
    if (province && isValidPm(province.pm25)) {
      const r = insertStmt.run(
        province.dt,
        'province',
        String(province.pv_idn),
        province.pv_tn,
        province.pv_en,
        '',
        province.pm25,
        isValidPm(province.pm25Avg24hr) ? province.pm25Avg24hr : 0
      )
      inserted += Number(r.changes)
    }

    for (const a of amphoes) {
      const r = insertStmt.run(
        a.dt,
        'amphoe',
        String(a.ap_idn),
        a.ap_tn,
        a.ap_en,
        String(pvCode),
        a.pm25,
        isValidPm(a.pm25Avg24hr) ? a.pm25Avg24hr : 0
      )
      inserted += Number(r.changes)
    }

    for (const t of tambons) {
      const r = insertStmt.run(
        t.dt,
        'tambon',
        String(t.tb_idn),
        t.tb_tn,
        t.tb_en,
        String(t.ap_idn),
        t.pm25,
        isValidPm(t.pm25Avg24hr) ? t.pm25Avg24hr : 0
      )
      inserted += Number(r.changes)
    }

    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }

  return { rowsInserted: inserted, latestRecordedAt, note: sourceNote }
}

async function collectOpenMeteoWindAndCams(): Promise<{
  windRows: number
  camsRows: number
}> {
  const db = getDb()
  const { province, districts } = loadSisaketGeo()

  // 1. Multi-coordinate wind speed & direction for all 22 districts in 1 request
  const points = districts.features.map((f) => ({
    code: f.properties.code,
    nameTh: f.properties.name_th,
    ...getCentroid(f.geometry),
  }))

  const lats = points.map((p) => p.lat).join(',')
  const lngs = points.map((p) => p.lng).join(',')
  const windUrl = `${SERVER_ENV.openMeteo.weatherUrl}?latitude=${lats}&longitude=${lngs}&current=wind_speed_10m,wind_direction_10m,temperature_2m&timezone=Asia%2FBangkok`

  let windRows = 0
  try {
    const windData = await fetchJson<
      | Array<{
          current?: {
            time: string
            wind_speed_10m?: number
            wind_direction_10m?: number
            temperature_2m?: number
          }
        }>
      | {
          current?: {
            time: string
            wind_speed_10m?: number
            wind_direction_10m?: number
            temperature_2m?: number
          }
        }
    >(windUrl)

    const items = Array.isArray(windData) ? windData : [windData]
    const insertWind = db.prepare(`
      INSERT OR IGNORE INTO wind_snapshots
        (recorded_at, amphoe_code, amphoe_name_th, lat, lng, wind_speed_10m, wind_direction_10m, temperature_2m)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)

    db.exec('BEGIN')
    try {
      points.forEach((pt, idx) => {
        const cur = items[idx]?.current
        if (!cur || typeof cur.wind_speed_10m !== 'number') return
        const r = insertWind.run(
          cur.time,
          pt.code,
          pt.nameTh,
          pt.lat,
          pt.lng,
          cur.wind_speed_10m,
          cur.wind_direction_10m ?? 0,
          cur.temperature_2m ?? null
        )
        windRows += Number(r.changes)
      })
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  } catch (err) {
    console.warn('Wind collection warning:', err)
  }

  // 2. Open-Meteo CAMS PM2.5 at Sisaket province centroid
  let camsRows = 0
  try {
    const provCentroid = province.features[0]
      ? getCentroid(province.features[0].geometry)
      : { lat: 15.05, lng: 104.33 }
    const camsUrl = `${SERVER_ENV.openMeteo.airQualityBaseUrl}/air-quality?latitude=${provCentroid.lat}&longitude=${provCentroid.lng}&current=pm2_5&timezone=Asia%2FBangkok`
    const camsData = await fetchJson<{
      current?: { time: string; pm2_5?: number }
    }>(camsUrl)
    if (camsData.current && isValidPm(camsData.current.pm2_5)) {
      const r = db
        .prepare(
          `INSERT OR IGNORE INTO pm25_snapshots
            (recorded_at, source, level, area_code, area_name_th, area_name_en, parent_code, pm25, pm25_avg_24h)
           VALUES (?, 'open_meteo', 'province', ?, ?, ?, '', ?, 0)`
        )
        .run(
          camsData.current.time,
          String(SERVER_ENV.province.code),
          SERVER_ENV.province.nameTh,
          SERVER_ENV.province.nameEn,
          camsData.current.pm2_5
        )
      camsRows = Number(r.changes)
    }
  } catch (err) {
    console.warn('Open-Meteo CAMS collection warning:', err)
  }

  return { windRows, camsRows }
}

async function collectNasaFirmsHotspots(): Promise<{
  hotspotRows: number
  statusNote: string
}> {
  if (!SERVER_ENV.nasaFirms.mapKey) {
    return { hotspotRows: 0, statusNote: 'hotspots:awaiting_key' }
  }

  const db = getDb()

  let csvText = ''
  let sourceUsed = SERVER_ENV.nasaFirms.source
  try {
    const res = await fetchNasaCsvWithFallback(SERVER_ENV.nasaFirms.bbox, 2, 12000)
    csvText = res.csv
    sourceUsed = res.sourceUsed
  } catch (err) {
    console.warn('NASA FIRMS hotspot collection warning:', err)
    return { hotspotRows: 0, statusNote: 'hotspots:timeout_or_error' }
  }
  const lines = csvText.trim().split(/\r?\n/)
  if (lines.length < 2) {
    return { hotspotRows: 0, statusNote: 'hotspots:0_in_bbox' }
  }

  const headers = lines[0].split(',')
  const idx = (col: string) => headers.indexOf(col)
  const iLat = idx('latitude')
  const iLng = idx('longitude')
  const iDate = idx('acq_date')
  const iTime = idx('acq_time')
  const iConf = idx('confidence')
  const iFrp = idx('frp')
  const iSat = idx('satellite')

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO hotspot_events
      (acq_date, acq_time, acq_datetime, lat, lng, confidence, frp, satellite, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nasa_firms')
  `)

  let inserted = 0
  db.exec('BEGIN')
  try {
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',')
      const lat = Number(cols[iLat])
      const lng = Number(cols[iLng])
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue

      const acqDate = cols[iDate] || ''
      const acqTime = (cols[iTime] || '0000').padStart(4, '0')
      const acqDatetime = `${acqDate}T${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)}:00Z`
      const loc = locatePointInSisaket(lat, lng)

      const r = stmt.run(
        acqDate,
        acqTime,
        acqDatetime,
        lat,
        lng,
        cols[iConf] || '',
        Number.isFinite(Number(cols[iFrp])) ? Number(cols[iFrp]) : null,
        cols[iSat] || SERVER_ENV.nasaFirms.source,
        loc?.district.code ?? 'NEAR_BORDER',
        loc?.district.name_th ?? 'พื้นที่ชายแดน/ใกล้เคียง',
        loc?.subdistrict?.code ?? '',
        loc?.subdistrict?.name_th ?? ''
      )
      inserted += Number(r.changes)
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }

  return { hotspotRows: inserted, statusNote: `hotspots:ok(${sourceUsed})` }
}

function evaluateWatchlistAlerts() {
  const db = getDb()
  const rules = db
    .prepare('SELECT * FROM watchlist_rules WHERE is_active = 1')
    .all() as Array<{
    id: number
    area_level: string
    area_code: string
    area_name_th: string
    threshold_pm25: number
    consecutive_hours: number
  }>

  const insertAlert = db.prepare(`
    INSERT OR IGNORE INTO alert_logs (rule_id, area_code, area_name_th, pm25, triggered_at)
    VALUES (?, ?, ?, ?, ?)
  `)

  for (const rule of rules) {
    const recent = db
      .prepare(
        `SELECT pm25, recorded_at FROM pm25_snapshots
         WHERE source = 'gistda' AND level = ? AND area_code = ?
         ORDER BY recorded_at DESC LIMIT ?`
      )
      .all(rule.area_level, rule.area_code, Math.max(1, rule.consecutive_hours)) as Array<{
      pm25: number
      recorded_at: string
    }>

    if (
      recent.length >= rule.consecutive_hours &&
      recent.every((r) => r.pm25 >= rule.threshold_pm25)
    ) {
      insertAlert.run(
        rule.id,
        rule.area_code,
        rule.area_name_th,
        recent[0].pm25,
        recent[0].recorded_at
      )
    }
  }
}

export async function runCollectionCycle() {
  const db = getDb()
  const startedAt = new Date().toISOString()

  try {
    const [gistdaRes, meteoRes, hotspotRes, groundRes] = await Promise.all([
      collectGistdaSnapshots(),
      collectOpenMeteoWindAndCams(),
      collectNasaFirmsHotspots(),
      getGroundComparisonSnapshot(true).catch(() => null),
    ])

    const forecastRes = await collectProvinceAndAmphoeGistdaForecasts(
      gistdaRes.latestRecordedAt
    ).catch(() => ({ forecastRows: 0, historyBackfilled: 0 }))

    evaluateWatchlistAlerts()

    const finishedAt = new Date().toISOString()
    const totalPmRows =
      gistdaRes.rowsInserted + meteoRes.camsRows + forecastRes.historyBackfilled
    const groundNote = groundRes
      ? `air4thai:${groundRes.air4thai.source}; dustboy:${groundRes.dustboy.liveReadingCount}/${groundRes.dustboy.totalStations}`
      : 'ground:skipped'
    const notes = `${gistdaRes.note}; gistda-pred:${forecastRes.forecastRows}; ${hotspotRes.statusNote}; ${groundNote}`

    db.prepare(
      `INSERT INTO collector_runs (started_at, finished_at, status, pm25_rows, wind_rows, hotspot_rows, notes)
       VALUES (?, ?, 'ok', ?, ?, ?, ?)`
    ).run(
      startedAt,
      finishedAt,
      totalPmRows,
      meteoRes.windRows,
      hotspotRes.hotspotRows,
      notes
    )

    return {
      status: 'ok',
      startedAt,
      finishedAt,
      pm25Rows: totalPmRows,
      windRows: meteoRes.windRows,
      hotspotRows: hotspotRes.hotspotRows,
      notes,
    }
  } catch (err) {
    const finishedAt = new Date().toISOString()
    const msg = err instanceof Error ? err.message : 'Unknown error'
    db.prepare(
      `INSERT INTO collector_runs (started_at, finished_at, status, notes)
       VALUES (?, ?, 'error', ?)`
    ).run(startedAt, finishedAt, msg)
    throw err
  }
}
