import fs from 'node:fs'
import https from 'node:https'
import tls from 'node:tls'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { locatePointInSisaket } from '../utils/geo.js'
import { getSisaketGroundSensors } from './guidanceService.js'

export interface Air4ThaiLiveReading {
  stationId: string
  nameTh: string
  areaTh: string
  lat: number
  lng: number
  amphoeNameTh: string
  tambonNameTh: string
  pm25: number | null
  pm10: number | null
  aqi: number | null
  o3: number | null
  co: number | null
  no2: number | null
  so2: number | null
  recordedAt: string
  source: 'live-air4thai' | 'cached-db' | 'unavailable'
  note?: string
}

export interface DustBoyStationReading {
  id: string
  stationId: string
  nameTh: string
  lat: number
  lng: number
  active: boolean
  amphoeCode?: number
  amphoeNameTh?: string
  tambonCode?: number
  tambonNameTh?: string
  pm25: number | null
  pm10: number | null
  aqi: number | null
  recordedAt: string | null
  readingSource: 'live-open-api' | 'cached-db' | 'registry-only'
}

export interface GroundComparisonPayload {
  fetchedAt: string
  air4thai: Air4ThaiLiveReading
  dustboy: {
    totalStations: number
    activeStations: number
    apiKeyConfigured: boolean
    liveReadingCount: number
    stations: DustBoyStationReading[]
  }
}

let cachedAgent: https.Agent | null = null
let cachedPayload: { expiresAt: number; data: GroundComparisonPayload } | null = null
let inflightRefresh: Promise<GroundComparisonPayload> | null = null
const CACHE_TTL_MS = 5 * 60 * 1000

function getAir4ThaiAgent(): https.Agent {
  if (cachedAgent) return cachedAgent
  let extraCa: string[] = []
  try {
    if (fs.existsSync(SERVER_ENV.air4thai.caPath)) {
      extraCa = [fs.readFileSync(SERVER_ENV.air4thai.caPath, 'utf8')]
    }
  } catch {
    // Fall back to Node root certificates if extra CA file cannot be read
  }
  cachedAgent = new https.Agent({
    ca: [...tls.rootCertificates, ...extraCa],
  })
  return cachedAgent
}

function parsePositiveMetric(raw: unknown): number | null {
  const num = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(num) || num < 0 || num === -999) return null
  return num
}

function parseAir4ThaiJson(url: string, timeoutMs = 7000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { agent: getAir4ThaiAgent(), timeout: timeoutMs },
      (res) => {
        if ((res.statusCode ?? 500) >= 400) {
          res.resume()
          reject(new Error(`Air4Thai HTTP ${res.statusCode}`))
          return
        }
        let body = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          body += chunk
        })
        res.on('end', () => {
          try {
            resolve(JSON.parse(body))
          } catch (err) {
            reject(err)
          }
        })
      }
    )
    req.on('timeout', () => {
      req.destroy(new Error('Air4Thai request timeout'))
    })
    req.on('error', reject)
  })
}

export async function fetchAndStoreAir4Thai(): Promise<Air4ThaiLiveReading> {
  const db = getDb()
  const stationId = SERVER_ENV.air4thai.stationId
  const url = `${SERVER_ENV.air4thai.apiUrl}?stationID=${encodeURIComponent(stationId)}`

  try {
    const payload = (await parseAir4ThaiJson(url)) as {
      stationID?: string
      nameTH?: string
      areaTH?: string
      lat?: string | number
      long?: string | number
      AQILast?: {
        date?: string
        time?: string
        PM25?: { value?: string; aqi?: string }
        PM10?: { value?: string }
        O3?: { value?: string }
        CO?: { value?: string }
        NO2?: { value?: string }
        SO2?: { value?: string }
        AQI?: { aqi?: string }
      }
    }

    const lat = Number(payload.lat) || 15.087087
    const lng = Number(payload.long) || 104.326787
    const loc = locatePointInSisaket(lat, lng)
    const last = payload.AQILast ?? {}
    const recordedAt =
      last.date && last.time
        ? `${last.date}T${last.time}:00+07:00`
        : new Date().toISOString()

    const pm25 = parsePositiveMetric(last.PM25?.value)
    const pm10 = parsePositiveMetric(last.PM10?.value)
    const aqi = parsePositiveMetric(last.PM25?.aqi ?? last.AQI?.aqi)
    const o3 = parsePositiveMetric(last.O3?.value)
    const co = parsePositiveMetric(last.CO?.value)
    const no2 = parsePositiveMetric(last.NO2?.value)
    const so2 = parsePositiveMetric(last.SO2?.value)

    const stationName = payload.nameTH || 'สถานีอุตุนิยมวิทยาศรีสะเกษ'
    const amphoeCode = loc?.district.code ?? '3301'
    const amphoeName = loc?.district.name_th ?? 'เมืองศรีสะเกษ'
    const tambonCode = loc?.subdistrict?.code ?? '330106'
    const tambonName = loc?.subdistrict?.name_th ?? 'หนองครก'

    db.prepare(
      `INSERT OR REPLACE INTO ground_readings
        (recorded_at, network, station_id, station_name_th, lat, lng, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th, pm25, pm10, aqi, o3, co, no2, so2, raw_status, fetched_at)
       VALUES (?, 'air4thai', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ok', datetime('now'))`
    ).run(
      recordedAt,
      stationId,
      stationName,
      lat,
      lng,
      amphoeCode,
      amphoeName,
      tambonCode,
      tambonName,
      pm25,
      pm10,
      aqi !== null ? Math.round(aqi) : null,
      o3,
      co,
      no2,
      so2
    )

    return {
      stationId,
      nameTh: stationName,
      areaTh: payload.areaTH || `ต.${tambonName} อ.${amphoeName}, ศรีสะเกษ`,
      lat,
      lng,
      amphoeNameTh: amphoeName,
      tambonNameTh: tambonName,
      pm25,
      pm10,
      aqi: aqi !== null ? Math.round(aqi) : null,
      o3,
      co,
      no2,
      so2,
      recordedAt,
      source: 'live-air4thai',
    }
  } catch (err) {
    const cachedRow = db
      .prepare(
        `SELECT * FROM ground_readings
         WHERE network = 'air4thai' AND station_id = ?
         ORDER BY recorded_at DESC LIMIT 1`
      )
      .get(stationId) as
      | {
          station_id: string
          station_name_th: string
          lat: number
          lng: number
          amphoe_name_th: string
          tambon_name_th: string
          pm25: number | null
          pm10: number | null
          aqi: number | null
          o3: number | null
          co: number | null
          no2: number | null
          so2: number | null
          recorded_at: string
        }
      | undefined

    if (cachedRow) {
      return {
        stationId: cachedRow.station_id,
        nameTh: cachedRow.station_name_th,
        areaTh: `ต.${cachedRow.tambon_name_th} อ.${cachedRow.amphoe_name_th}, ศรีสะเกษ`,
        lat: cachedRow.lat,
        lng: cachedRow.lng,
        amphoeNameTh: cachedRow.amphoe_name_th,
        tambonNameTh: cachedRow.tambon_name_th,
        pm25: cachedRow.pm25,
        pm10: cachedRow.pm10,
        aqi: cachedRow.aqi,
        o3: cachedRow.o3,
        co: cachedRow.co,
        no2: cachedRow.no2,
        so2: cachedRow.so2,
        recordedAt: cachedRow.recorded_at,
        source: 'cached-db',
        note: 'ใช้ค่าบันทึกล่าสุดจากฐานข้อมูลเนื่องจากปลายทาง Air4Thai ตอบสนองช้า',
      }
    }

    return {
      stationId,
      nameTh: 'สถานีอุตุนิยมวิทยาศรีสะเกษ',
      areaTh: 'ต.หนองครก อ.เมือง, ศรีสะเกษ',
      lat: 15.087087,
      lng: 104.326787,
      amphoeNameTh: 'เมืองศรีสะเกษ',
      tambonNameTh: 'หนองครก',
      pm25: null,
      pm10: null,
      aqi: null,
      o3: null,
      co: null,
      no2: null,
      so2: null,
      recordedAt: '',
      source: 'unavailable',
      note:
        err instanceof Error
          ? `ไม่สามารถดึงค่าสดจาก Air4Thai ได้ (${err.message})`
          : 'ไม่สามารถดึงค่าสดจาก Air4Thai ได้',
    }
  }
}

export async function fetchAndStoreDustBoy(): Promise<
  GroundComparisonPayload['dustboy']
> {
  const db = getDb()
  const dustBoySites = getSisaketGroundSensors().filter(
    (s) => s.network === 'DustBoy'
  )
  const apiKey = SERVER_ENV.cmuccdc.apiKey
  const apiKeyConfigured = apiKey.length > 0

  if (apiKeyConfigured) {
    const insertStmt = db.prepare(
      `INSERT OR REPLACE INTO ground_readings
        (recorded_at, network, station_id, station_name_th, lat, lng, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th, pm25, pm10, aqi, raw_status, fetched_at)
       VALUES (?, 'dustboy', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ok', datetime('now'))`
    )

    const batchSize = 5
    for (let i = 0; i < dustBoySites.length; i += batchSize) {
      const batch = dustBoySites.slice(i, i + batchSize)
      await Promise.all(
        batch.map(async (site) => {
          const stationId = site.id.replace(/^dustboy-/, '')
          try {
            const res = await fetch(
              `${SERVER_ENV.cmuccdc.openApiBaseUrl}/data/${encodeURIComponent(stationId)}`,
              {
                headers: { Authorization: `Bearer ${apiKey}` },
                cache: 'no-store',
                signal: AbortSignal.timeout(6000),
              }
            )
            if (!res.ok) return
            const raw = (await res.json()) as
              | {
                  pm25?: number | string
                  pm10?: number | string
                  th_aqi?: number | string
                  log_datetime?: string
                }
              | Array<{
                  pm25?: number | string
                  pm10?: number | string
                  th_aqi?: number | string
                  log_datetime?: string
                }>
            const item = Array.isArray(raw) ? raw[0] : raw
            if (!item) return
            const pm25 = parsePositiveMetric(item.pm25)
            const pm10 = parsePositiveMetric(item.pm10)
            const aqi = parsePositiveMetric(item.th_aqi)
            if (pm25 === null) return
            const recordedAt = item.log_datetime
              ? item.log_datetime.replace(' ', 'T') +
                (item.log_datetime.includes('+') ||
                item.log_datetime.endsWith('Z')
                  ? ''
                  : '+07:00')
              : new Date().toISOString()

            insertStmt.run(
              recordedAt,
              stationId,
              site.nameTh,
              site.lat,
              site.lng,
              String(site.amphoeCode ?? ''),
              site.amphoeNameTh ?? '',
              String(site.tambonCode ?? ''),
              site.tambonNameTh ?? '',
              pm25,
              pm10,
              aqi !== null ? Math.round(aqi) : null
            )
          } catch {
            // Skip unreachable individual station cleanly
          }
        })
      )
    }
  }

  const latestRows = db
    .prepare(
      `SELECT g1.station_id, g1.pm25, g1.pm10, g1.aqi, g1.recorded_at
       FROM ground_readings g1
       INNER JOIN (
         SELECT station_id, MAX(recorded_at) as max_dt
         FROM ground_readings
         WHERE network = 'dustboy'
         GROUP BY station_id
       ) g2 ON g1.station_id = g2.station_id AND g1.recorded_at = g2.max_dt
       WHERE g1.network = 'dustboy'`
    )
    .all() as Array<{
    station_id: string
    pm25: number | null
    pm10: number | null
    aqi: number | null
    recorded_at: string
  }>

  const byStation = new Map(latestRows.map((r) => [r.station_id, r]))

  const stations: DustBoyStationReading[] = dustBoySites.map((site) => {
    const stationId = site.id.replace(/^dustboy-/, '')
    const row = byStation.get(stationId)
    return {
      id: site.id,
      stationId,
      nameTh: site.nameTh,
      lat: site.lat,
      lng: site.lng,
      active: site.active,
      amphoeCode: site.amphoeCode,
      amphoeNameTh: site.amphoeNameTh,
      tambonCode: site.tambonCode,
      tambonNameTh: site.tambonNameTh,
      pm25: row?.pm25 ?? null,
      pm10: row?.pm10 ?? null,
      aqi: row?.aqi ?? null,
      recordedAt: row?.recorded_at ?? null,
      readingSource: row
        ? apiKeyConfigured
          ? 'live-open-api'
          : 'cached-db'
        : 'registry-only',
    }
  })

  return {
    totalStations: stations.length,
    activeStations: stations.filter((s) => s.active).length,
    apiKeyConfigured,
    liveReadingCount: stations.filter((s) => s.pm25 !== null).length,
    stations,
  }
}

export async function getGroundComparisonSnapshot(
  forceRefresh = false
): Promise<GroundComparisonPayload> {
  if (!forceRefresh && cachedPayload && cachedPayload.expiresAt > Date.now()) {
    return cachedPayload.data
  }
  if (!forceRefresh && inflightRefresh) {
    return inflightRefresh
  }

  inflightRefresh = (async () => {
    const [air4thai, dustboy] = await Promise.all([
      fetchAndStoreAir4Thai(),
      fetchAndStoreDustBoy(),
    ])
    const data: GroundComparisonPayload = {
      fetchedAt: new Date().toISOString(),
      air4thai,
      dustboy,
    }
    cachedPayload = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data,
    }
    return data
  })()

  try {
    return await inflightRefresh
  } finally {
    inflightRefresh = null
  }
}
