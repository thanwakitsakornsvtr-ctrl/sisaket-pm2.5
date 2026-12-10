import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { loadSisaketGeo } from '../utils/geo.js'
import { buildActivityWindows } from './guidanceService.js'

type AreaLevel = 'province' | 'amphoe' | 'tambon'

interface GistdaGraphResponse {
  status?: number
  graphPredictByHrs?: Array<[number, string]>
  graphHistory24hrs?: Array<[number, string]>
}

export interface GistdaForecastSeries {
  source: 'gistda-db'
  currentPm25: number | null
  currentTime: string | null
  hourly: Array<{ time: string; pm25: number | null; isForecast: boolean }>
  activityWindows: ReturnType<typeof buildActivityWindows>
}

const inFlightSync = new Map<string, Promise<void>>()

function isValidPm(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0
}

async function fetchGistdaJson(url: string): Promise<GistdaGraphResponse | null> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    return (await res.json()) as GistdaGraphResponse
  } catch {
    return null
  }
}

function getAreaMeta(level: AreaLevel, areaCode: string): {
  nameTh: string
  nameEn: string
  parentCode: string
} {
  const db = getDb()
  const existing = db
    .prepare(
      `SELECT area_name_th, area_name_en, parent_code
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = ? AND area_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(level, areaCode) as
    | { area_name_th: string; area_name_en: string; parent_code: string }
    | undefined

  if (existing) {
    return {
      nameTh: existing.area_name_th,
      nameEn: existing.area_name_en,
      parentCode: existing.parent_code,
    }
  }

  const { province, districts, subdistricts } = loadSisaketGeo()
  if (level === 'province') {
    const p = province.features[0]?.properties
    return {
      nameTh: p?.name_th ?? SERVER_ENV.province.nameTh,
      nameEn: p?.name_en ?? SERVER_ENV.province.nameEn,
      parentCode: '',
    }
  }
  if (level === 'amphoe') {
    const d = districts.features.find(
      (f) => String(f.properties.code) === areaCode
    )
    return {
      nameTh: d?.properties.name_th ?? areaCode,
      nameEn: d?.properties.name_en ?? '',
      parentCode: String(SERVER_ENV.province.code),
    }
  }
  const t = subdistricts.features.find(
    (f) => String(f.properties.code) === areaCode
  )
  return {
    nameTh: t?.properties.name_th ?? areaCode,
    nameEn: t?.properties.name_en ?? '',
    parentCode: String(t?.properties.district_code ?? ''),
  }
}

function saveForecastPairs(
  level: AreaLevel,
  areaCode: string,
  issuedAt: string,
  pairs: Array<[number, string]>
): number {
  if (!Array.isArray(pairs) || pairs.length === 0) return 0
  const db = getDb()
  const stmt = db.prepare(`
    INSERT INTO pm25_forecasts (source, level, area_code, issued_at, target_dt, pm25)
    VALUES ('gistda', ?, ?, ?, ?, ?)
    ON CONFLICT(source, level, area_code, target_dt)
    DO UPDATE SET pm25 = excluded.pm25, issued_at = excluded.issued_at
  `)

  let saved = 0
  db.exec('BEGIN')
  try {
    for (const pair of pairs) {
      const val = pair?.[0]
      const dt = pair?.[1]
      if (!isValidPm(val) || typeof dt !== 'string' || !dt) continue
      const r = stmt.run(level, areaCode, issuedAt, dt, val)
      saved += Number(r.changes)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  return saved
}

function backfillHistoryPairs(
  level: AreaLevel,
  areaCode: string,
  pairs: Array<[number, string]>
): number {
  if (!Array.isArray(pairs) || pairs.length === 0) return 0
  const meta = getAreaMeta(level, areaCode)
  const db = getDb()
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO pm25_snapshots
      (recorded_at, source, level, area_code, area_name_th, area_name_en, parent_code, pm25, pm25_avg_24h)
    VALUES (?, 'gistda', ?, ?, ?, ?, ?, ?, 0)
  `)

  let inserted = 0
  db.exec('BEGIN')
  try {
    for (const pair of pairs) {
      const val = pair?.[0]
      const dt = pair?.[1]
      if (!isValidPm(val) || typeof dt !== 'string' || !dt) continue
      const r = stmt.run(
        dt,
        level,
        areaCode,
        meta.nameTh,
        meta.nameEn,
        meta.parentCode,
        val
      )
      inserted += Number(r.changes)
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
  return inserted
}

export async function syncSingleAreaGistdaForecastAnd24h(
  level: AreaLevel,
  areaCode: string,
  issuedAtHint?: string
): Promise<{ forecastRows: number; historyBackfilled: number }> {
  const base = SERVER_ENV.gistda.baseUrl
  const predUrl =
    level === 'province'
      ? `${base}/pred/getPM25byProvince?pv_idn=${encodeURIComponent(areaCode)}`
      : level === 'amphoe'
        ? `${base}/pred/getPM25byAmphoe?ap_idn=${encodeURIComponent(areaCode)}`
        : `${base}/pred/getPM25byTambon?tb_idn=${encodeURIComponent(areaCode)}`

  const histUrl =
    level === 'province'
      ? `${base}/getPM25byProvince24hrs?pv_idn=${encodeURIComponent(areaCode)}`
      : level === 'amphoe'
        ? `${base}/getPM25byAmphoe24hrs?ap_idn=${encodeURIComponent(areaCode)}`
        : `${base}/getPM25byTambon24hrs?tb_idn=${encodeURIComponent(areaCode)}`

  const [predJson, histJson] = await Promise.all([
    fetchGistdaJson(predUrl),
    fetchGistdaJson(histUrl),
  ])

  const histPairs = histJson?.graphHistory24hrs ?? []
  const predPairs = predJson?.graphPredictByHrs ?? []
  const latestHistDt =
    histPairs.length > 0 ? histPairs[histPairs.length - 1][1] : undefined
  const issuedAt = issuedAtHint || latestHistDt || new Date().toISOString()

  const historyBackfilled = backfillHistoryPairs(level, areaCode, histPairs)
  const forecastRows = saveForecastPairs(level, areaCode, issuedAt, predPairs)

  return { forecastRows, historyBackfilled }
}

/**
 * Collects GISTDA 3h forecasts + 24h backfill for Province + 22 Amphoes in batches.
 * Called automatically during scheduled collection cycles so DB stays warm without per-request API calls.
 */
export async function collectProvinceAndAmphoeGistdaForecasts(
  issuedAt?: string
): Promise<{ forecastRows: number; historyBackfilled: number }> {
  const { districts } = loadSisaketGeo()
  const pvCode = String(SERVER_ENV.province.code)
  const amphoeCodes = districts.features.map((f) => String(f.properties.code))

  let forecastRows = 0
  let historyBackfilled = 0

  const pvRes = await syncSingleAreaGistdaForecastAnd24h(
    'province',
    pvCode,
    issuedAt
  ).catch(() => ({ forecastRows: 0, historyBackfilled: 0 }))
  forecastRows += pvRes.forecastRows
  historyBackfilled += pvRes.historyBackfilled

  const batchSize = SERVER_ENV.gistda.batchSize
  for (let i = 0; i < amphoeCodes.length; i += batchSize) {
    const batch = amphoeCodes.slice(i, i + batchSize)
    const results = await Promise.all(
      batch.map((code) =>
        syncSingleAreaGistdaForecastAnd24h('amphoe', code, issuedAt).catch(
          () => ({ forecastRows: 0, historyBackfilled: 0 })
        )
      )
    )
    for (const r of results) {
      forecastRows += r.forecastRows
      historyBackfilled += r.historyBackfilled
    }
  }

  return { forecastRows, historyBackfilled }
}

/**
 * Reads GISTDA 24h history + 3h forecast from SQLite first.
 * Only calls GISTDA API when DB lacks a forecast for the latest GISTDA hour,
 * then caches it in SQLite so subsequent requests hit DB with 0 external calls.
 */
export async function getGistdaHourlySeries(
  level: AreaLevel,
  areaCode: string
): Promise<GistdaForecastSeries> {
  const db = getDb()

  const readFromDb = () => {
    const historyRows = (
      db
        .prepare(
          `SELECT recorded_at as time, ROUND(pm25, 2) as pm25
           FROM pm25_snapshots
           WHERE source = 'gistda' AND level = ? AND area_code = ?
           ORDER BY recorded_at DESC
           LIMIT 24`
        )
        .all(level, areaCode) as Array<{ time: string; pm25: number }>
    ).reverse()

    const latestTime =
      historyRows.length > 0 ? historyRows[historyRows.length - 1].time : ''

    const forecastRows = db
      .prepare(
        `SELECT target_dt as time, ROUND(pm25, 2) as pm25, issued_at as issuedAt
         FROM pm25_forecasts
         WHERE source = 'gistda' AND level = ? AND area_code = ? AND target_dt > ?
         ORDER BY target_dt ASC
         LIMIT 6`
      )
      .all(level, areaCode, latestTime) as Array<{
      time: string
      pm25: number
      issuedAt: string
    }>

    return { historyRows, latestTime, forecastRows }
  }

  let { historyRows, latestTime, forecastRows } = readFromDb()

  const globalLatest = db
    .prepare(
      `SELECT MAX(recorded_at) as dt FROM pm25_snapshots WHERE source = 'gistda' AND level = 'province'`
    )
    .get() as { dt: string | null }
  const referenceLatest = globalLatest.dt || latestTime

  const needsForecastSync =
    forecastRows.length === 0 ||
    (referenceLatest &&
      forecastRows.some((f) => f.issuedAt < referenceLatest)) ||
    historyRows.length < 18

  if (needsForecastSync) {
    const lockKey = `${level}:${areaCode}`
    let pending = inFlightSync.get(lockKey)
    if (!pending) {
      pending = syncSingleAreaGistdaForecastAnd24h(
        level,
        areaCode,
        referenceLatest || undefined
      )
        .then(() => undefined)
        .finally(() => {
          inFlightSync.delete(lockKey)
        })
      inFlightSync.set(lockKey, pending)
    }
    await pending.catch(() => undefined)
    ;({ historyRows, latestTime, forecastRows } = readFromDb())
  }

  const hourly = [
    ...historyRows.map((h) => ({
      time: h.time,
      pm25: h.pm25,
      isForecast: false,
    })),
    ...forecastRows.map((f) => ({
      time: f.time,
      pm25: f.pm25,
      isForecast: true,
    })),
  ]

  const latestPoint =
    historyRows.length > 0 ? historyRows[historyRows.length - 1] : null

  return {
    source: 'gistda-db',
    currentPm25: latestPoint ? latestPoint.pm25 : null,
    currentTime: latestPoint ? latestPoint.time : null,
    hourly,
    activityWindows: buildActivityWindows(hourly),
  }
}
