import { Router } from 'express'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import {
  buildActivityWindows,
  buildPublicGuidance,
  classifyPm25Level,
  getSisaketGroundSensors,
} from '../services/guidanceService.js'
import { getGroundComparisonSnapshot } from '../services/groundReadingService.js'
import { getGistdaHourlySeries } from '../services/gistdaForecastService.js'
import {
  getCentroid,
  loadSisaketGeo,
  locatePointInSisaket,
} from '../utils/geo.js'

export const publicRouter = Router()

interface CachedForecastPayload {
  currentPm25: number | null
  currentPm10: number | null
  currentTime: string | null
  hourly: Array<{ time: string; pm25: number | null; isForecast: boolean }>
  activityWindows: ReturnType<typeof buildActivityWindows>
}

const OPEN_METEO_CACHE_TTL_MS = 5 * 60 * 1000
const openMeteoCache = new Map<
  string,
  { expiresAt: number; payload: CachedForecastPayload }
>()

async function fetchOpenMeteoHourly(lat: number, lng: number) {
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`
  const cached = openMeteoCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: 'pm2_5,pm10',
    hourly: 'pm2_5',
    past_days: '1',
    forecast_days: '2',
    timezone: 'Asia/Bangkok',
  })
  const url = `${SERVER_ENV.openMeteo.airQualityBaseUrl}/air-quality?${params.toString()}`

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) continue
      const data = (await res.json()) as {
        current?: { time: string; pm2_5?: number; pm10?: number }
        hourly?: { time: string[]; pm2_5: Array<number | null> }
      }
      const nowTime = data.current?.time ?? ''
      const nowMs = nowTime ? Date.parse(nowTime) : Date.now()
      const times = data.hourly?.time ?? []
      const vals = data.hourly?.pm2_5 ?? []
      const hourly = times.map((t, i) => ({
        time: t,
        pm25: typeof vals[i] === 'number' ? vals[i] : null,
        isForecast: Date.parse(t) > nowMs,
      }))
      const payload: CachedForecastPayload = {
        currentPm25:
          typeof data.current?.pm2_5 === 'number' ? data.current.pm2_5 : null,
        currentPm10:
          typeof data.current?.pm10 === 'number' ? data.current.pm10 : null,
        currentTime: nowTime || null,
        hourly,
        activityWindows: buildActivityWindows(
          hourly.filter(
            (h) => h.isForecast || Date.parse(h.time) >= nowMs - 6 * 3600000
          )
        ),
      }
      openMeteoCache.set(cacheKey, {
        expiresAt: Date.now() + OPEN_METEO_CACHE_TTL_MS,
        payload,
      })
      return payload
    } catch {
      // retry once before falling back cleanly
    }
  }

  return cached?.payload ?? null
}

function getAreaWeatherTelemetry(
  db: ReturnType<typeof getDb>,
  level: 'province' | 'amphoe' | 'tambon',
  areaCode: string,
  parentCode: string
) {
  if (level === 'province') {
    const provWind = db
      .prepare(
        `SELECT AVG(wind_speed_10m) as avg_speed,
                AVG(temperature_2m) as avg_temp
         FROM wind_snapshots
         WHERE recorded_at = (SELECT MAX(recorded_at) FROM wind_snapshots)`
      )
      .get() as { avg_speed: number | null; avg_temp: number | null } | undefined

    const capitalWind = db
      .prepare(
        `SELECT wind_direction_10m
         FROM wind_snapshots
         WHERE recorded_at = (SELECT MAX(recorded_at) FROM wind_snapshots)
         ORDER BY amphoe_code ASC LIMIT 1`
      )
      .get() as { wind_direction_10m: number | null } | undefined

    return {
      avgWindSpeedKmh:
        typeof provWind?.avg_speed === 'number'
          ? Number(provWind.avg_speed.toFixed(1))
          : null,
      windDirectionDeg:
        typeof capitalWind?.wind_direction_10m === 'number'
          ? Math.round(capitalWind.wind_direction_10m)
          : null,
      temperatureC:
        typeof provWind?.avg_temp === 'number'
          ? Number(provWind.avg_temp.toFixed(1))
          : null,
    }
  }

  const targetAmphoeCode = level === 'tambon' ? parentCode : areaCode
  const windRow = db
    .prepare(
      `SELECT wind_speed_10m, wind_direction_10m, temperature_2m
       FROM wind_snapshots
       WHERE amphoe_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(targetAmphoeCode) as
    | {
        wind_speed_10m: number | null
        wind_direction_10m: number | null
        temperature_2m: number | null
      }
    | undefined

  return {
    avgWindSpeedKmh:
      typeof windRow?.wind_speed_10m === 'number'
        ? Number(windRow.wind_speed_10m.toFixed(1))
        : null,
    windDirectionDeg:
      typeof windRow?.wind_direction_10m === 'number'
        ? Math.round(windRow.wind_direction_10m)
        : null,
    temperatureC:
      typeof windRow?.temperature_2m === 'number'
        ? Number(windRow.temperature_2m.toFixed(1))
        : null,
  }
}

function buildAreaPayload(areaCode: string) {
  const db = getDb()
  const row = db
    .prepare(
      `SELECT recorded_at, level, area_code, area_name_th, area_name_en, parent_code, pm25, pm25_avg_24h
       FROM pm25_snapshots
       WHERE source = 'gistda' AND area_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(areaCode) as
    | {
        recorded_at: string
        level: 'province' | 'amphoe' | 'tambon'
        area_code: string
        area_name_th: string
        area_name_en: string
        parent_code: string
        pm25: number
        pm25_avg_24h: number
      }
    | undefined

  if (!row) return null

  let parentNameTh = ''
  if (row.level === 'tambon' && row.parent_code) {
    const p = db
      .prepare(
        `SELECT area_name_th FROM pm25_snapshots
         WHERE source = 'gistda' AND level = 'amphoe' AND area_code = ?
         ORDER BY recorded_at DESC LIMIT 1`
      )
      .get(row.parent_code) as { area_name_th: string } | undefined
    parentNameTh = p?.area_name_th ?? ''
  }

  const sensors = getSisaketGroundSensors().filter((s) => {
    if (row.level === 'province') return true
    if (row.level === 'amphoe') return String(s.amphoeCode) === row.area_code
    return String(s.tambonCode) === row.area_code
  })

  const hasGroundSensor = sensors.length > 0
  const trustNote = hasGroundSensor
    ? `พื้นที่นี้มีจุดตรวจวัดภาคพื้นดิน (${sensors.length} จุด) แสดงผลอ้างอิงร่วมกับแบบจำลองดาวเทียม GISTDA`
    : 'ค่าประมาณการจากดาวเทียม GISTDA (ความสอดคล้องอ้างอิงจากโมเดล GISTDA ช่วงฤดูฝุ่น ~80%, คลาดเคลื่อนเฉลี่ยราว 4–5 µg/m³ และอาจต่ำกว่านี้เมื่อมีเมฆมากหรือความชื้นสูง) เนื่องจากตำบลนี้ยังไม่มีเครื่องวัดภาคพื้นดิน'

  const { province, districts, subdistricts } = loadSisaketGeo()
  let centroid = { lat: 15.05, lng: 104.33 }
  if (row.level === 'province' && province.features[0]) {
    centroid = getCentroid(province.features[0].geometry)
  } else if (row.level === 'amphoe') {
    const f = districts.features.find((d) => d.properties.code === row.area_code)
    if (f) centroid = getCentroid(f.geometry)
  } else if (row.level === 'tambon') {
    const f = subdistricts.features.find(
      (s) => s.properties.code === row.area_code
    )
    if (f) centroid = getCentroid(f.geometry)
  }

  const weather = getAreaWeatherTelemetry(
    db,
    row.level,
    row.area_code,
    row.parent_code
  )

  return {
    areaCode: row.area_code,
    level: row.level,
    nameTh: row.area_name_th,
    parentCode: row.parent_code,
    parentNameTh,
    pm25: row.pm25,
    pm25Avg24h: row.pm25_avg_24h,
    recordedAt: row.recorded_at,
    guidance: buildPublicGuidance(row.pm25, { windSpeedKmh: weather.avgWindSpeedKmh }),
    hasGroundSensor,
    groundSensorCount: sensors.length,
    groundSensors: sensors,
    trustNote,
    avgWindSpeedKmh: weather.avgWindSpeedKmh,
    windDirectionDeg: weather.windDirectionDeg,
    temperatureC: weather.temperatureC,
    centroid,
  }
}

publicRouter.get('/overview', async (_req, res) => {
  const payload = buildAreaPayload(String(SERVER_ENV.province.code))
  if (!payload) {
    res.status(503).json({ error: 'ยังไม่มีข้อมูลในระบบ กรุณารอสักครู่' })
    return
  }

  const db = getDb()
  const topAmphoes = db
    .prepare(
      `SELECT area_code, area_name_th, pm25, pm25_avg_24h
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe'
         AND recorded_at = (SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = 'amphoe')
       ORDER BY pm25 DESC LIMIT 5`
    )
    .all()

  const forecast = await getGistdaHourlySeries(
    payload.level,
    payload.areaCode
  )

  res.json({
    ...payload,
    topAmphoes,
    forecast,
  })
})

publicRouter.get('/map-summary', (_req, res) => {
  const db = getDb()
  const latest = db
    .prepare(
      `SELECT MAX(recorded_at) as recorded_at
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe'`
    )
    .get() as { recorded_at: string | null } | undefined

  if (!latest?.recorded_at) {
    res.status(503).json({ error: 'ยังไม่มีข้อมูลแผนที่ในระบบ กรุณารอสักครู่' })
    return
  }

  const rows = db
    .prepare(
      `SELECT area_code, area_name_th, pm25, pm25_avg_24h
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe' AND recorded_at = ?
       ORDER BY pm25 DESC`
    )
    .all(latest.recorded_at) as Array<{
    area_code: string
    area_name_th: string
    pm25: number
    pm25_avg_24h: number
  }>

  res.json({
    recordedAt: latest.recorded_at,
    amphoes: rows.map((r) => {
      const cls = classifyPm25Level(r.pm25)
      return {
        areaCode: r.area_code,
        nameTh: r.area_name_th,
        pm25: r.pm25,
        pm25Avg24h: r.pm25_avg_24h,
        levelKey: cls.levelKey,
        labelTh: cls.labelTh,
        color: cls.color,
      }
    }),
    groundSensors: getSisaketGroundSensors(),
  })
})

publicRouter.get('/area/:code', async (req, res) => {
  const payload = buildAreaPayload(String(req.params.code))
  if (!payload) {
    res.status(404).json({ error: 'ไม่พบข้อมูลพื้นที่ที่เลือก' })
    return
  }
  const forecast = await getGistdaHourlySeries(
    payload.level,
    payload.areaCode
  )
  res.json({ ...payload, forecast })
})

publicRouter.get('/locate', async (req, res) => {
  const lat = Number(req.query.lat)
  const lng = Number(req.query.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    res.status(400).json({ error: 'พิกัดไม่ถูกต้อง' })
    return
  }

  const matched = locatePointInSisaket(lat, lng)
  if (!matched) {
    const fallback = buildAreaPayload(String(SERVER_ENV.province.code))
    const forecast = fallback
      ? await getGistdaHourlySeries(fallback.level, fallback.areaCode)
      : null
    res.json({
      insideSisaket: false,
      message: 'ตำแหน่งของคุณอยู่นอกเขตจังหวัดศรีสะเกษ ระบบจึงแสดงภาพรวมทั้งจังหวัดแทน',
      area: fallback ? { ...fallback, forecast } : null,
    })
    return
  }

  const targetCode = matched.subdistrict?.code ?? matched.district.code
  const area = buildAreaPayload(targetCode)
  const forecast = area
    ? await getGistdaHourlySeries(area.level, area.areaCode)
    : null

  res.json({
    insideSisaket: true,
    detectedLabel: matched.subdistrict
      ? `ต.${matched.subdistrict.name_th} อ.${matched.district.name_th}`
      : `อ.${matched.district.name_th}`,
    area: area ? { ...area, forecast } : null,
  })
})

publicRouter.get('/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim()
  if (!q) {
    res.json({ results: [] })
    return
  }

  const db = getDb()
  const like = `%${q}%`

  const adminAreas = db
    .prepare(
      `SELECT DISTINCT p.area_code as code, p.level, p.area_name_th as name_th,
              p.parent_code, p.pm25,
              COALESCE(a.area_name_th, '') as amphoe_name_th
       FROM pm25_snapshots p
       LEFT JOIN pm25_snapshots a
         ON a.source = 'gistda' AND a.level = 'amphoe' AND a.area_code = p.parent_code
         AND a.recorded_at = p.recorded_at
       WHERE p.source = 'gistda' AND p.level IN ('amphoe', 'tambon')
         AND p.recorded_at = (SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda')
         AND (p.area_name_th LIKE ? OR p.area_name_en LIKE ?)
       ORDER BY CASE p.level WHEN 'amphoe' THEN 0 ELSE 1 END, p.area_name_th
       LIMIT 12`
    )
    .all(like, like) as Array<{
    code: string
    level: 'amphoe' | 'tambon'
    name_th: string
    parent_code: string
    pm25: number
    amphoe_name_th: string
  }>

  const results: Array<{
    id: string
    type: 'amphoe' | 'tambon' | 'sensor' | 'poi'
    label: string
    sublabel: string
    areaCode: string
    pm25?: number
  }> = adminAreas.map((r) => ({
    id: `area-${r.code}`,
    type: r.level,
    label: r.level === 'amphoe' ? `อ.${r.name_th}` : `ต.${r.name_th}`,
    sublabel:
      r.level === 'amphoe'
        ? 'อำเภอใน จ.ศรีสะเกษ'
        : `อ.${r.amphoe_name_th} จ.ศรีสะเกษ`,
    areaCode: r.code,
    pm25: r.pm25,
  }))

  // Search physical hospital/health station landmarks
  const sensorMatches = getSisaketGroundSensors().filter((s) =>
    s.nameTh.toLowerCase().includes(q.toLowerCase())
  )
  for (const s of sensorMatches.slice(0, 6)) {
    const code = String(s.tambonCode ?? s.amphoeCode ?? '')
    if (!code) continue
    results.push({
      id: `landmark-${s.id}`,
      type: 'sensor',
      label: s.nameTh,
      sublabel: `${s.tambonNameTh ? `ต.${s.tambonNameTh} ` : ''}${s.amphoeNameTh ? `อ.${s.amphoeNameTh}` : ''}`,
      areaCode: code,
    })
  }

  // Search cached POIs (schools/villages)
  const cachedPois = db
    .prepare(
      `SELECT name_th, category, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th
       FROM poi_cache
       WHERE name_th LIKE ? OR query_key LIKE ?
       LIMIT 6`
    )
    .all(like, like) as Array<{
    name_th: string
    category: string
    amphoe_code: string
    amphoe_name_th: string
    tambon_code: string
    tambon_name_th: string
  }>

  for (const p of cachedPois) {
    results.push({
      id: `poi-${p.name_th}-${p.tambon_code}`,
      type: 'poi',
      label: p.name_th,
      sublabel: `${p.tambon_name_th ? `ต.${p.tambon_name_th} ` : ''}อ.${p.amphoe_name_th}`,
      areaCode: p.tambon_code || p.amphoe_code,
    })
  }

  // If searching for school/village name >= 3 chars with few local hits, query Nominatim bounded to Sisaket
  if (q.length >= 3 && results.length < 5) {
    try {
      const nomParams = new URLSearchParams({
        q: `${q} ศรีสะเกษ`,
        format: 'json',
        viewbox: '103.85,15.65,105.05,14.20',
        bounded: '1',
        limit: '5',
      })
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?${nomParams.toString()}`,
        {
          headers: {
            'User-Agent': 'SisaketPM25Monitor/1.0 (civic-environmental-app)',
          },
        }
      )
      if (nomRes.ok) {
        const nomData = (await nomRes.json()) as Array<{
          display_name: string
          lat: string
          lon: string
          type?: string
        }>
        const insertPoi = db.prepare(`
          INSERT OR IGNORE INTO poi_cache
            (query_key, name_th, category, lat, lng, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        for (const item of nomData) {
          const lat = Number(item.lat)
          const lng = Number(item.lon)
          const loc = locatePointInSisaket(lat, lng)
          if (!loc) continue
          const shortName = item.display_name.split(',')[0].trim()
          const targetCode = loc.subdistrict?.code ?? loc.district.code
          insertPoi.run(
            q,
            shortName,
            item.type || 'place',
            lat,
            lng,
            loc.district.code,
            loc.district.name_th,
            loc.subdistrict?.code ?? '',
            loc.subdistrict?.name_th ?? ''
          )
          if (!results.some((r) => r.label === shortName)) {
            results.push({
              id: `nom-${shortName}-${targetCode}`,
              type: 'poi',
              label: shortName,
              sublabel: `${loc.subdistrict ? `ต.${loc.subdistrict.name_th} ` : ''}อ.${loc.district.name_th}`,
              areaCode: targetCode,
            })
          }
        }
      }
    } catch {
      // ignore Nominatim timeouts cleanly
    }
  }

  res.json({ results: results.slice(0, 15) })
})

publicRouter.get('/methodology', async (_req, res) => {
  const db = getDb()
  const { province: provGeo } = loadSisaketGeo()
  const provCentroid = provGeo.features[0]
    ? getCentroid(provGeo.features[0].geometry)
    : { lat: 15.05, lng: 104.33 }

  const provinceRow = db
    .prepare(
      `SELECT CAST(area_code AS INTEGER) as pv_idn, area_name_th as pv_tn, area_name_en as pv_en, pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'province' AND area_code = ?
       ORDER BY recorded_at DESC LIMIT 1`
    )
    .get(String(SERVER_ENV.province.code)) as
    | {
        pv_idn: number
        pv_tn: string
        pv_en: string
        pm25: number
        pm25Avg24hr: number
        dt: string
      }
    | undefined

  const amphoes = db
    .prepare(
      `SELECT CAST(area_code AS INTEGER) as ap_idn, area_name_th as ap_tn, area_name_en as ap_en, pm25, pm25_avg_24h as pm25Avg24hr, recorded_at as dt
       FROM pm25_snapshots
       WHERE source = 'gistda' AND level = 'amphoe' AND recorded_at = (
         SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = 'amphoe'
       )
       ORDER BY CAST(area_code AS INTEGER)`
    )
    .all() as Array<{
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
       WHERE t.source = 'gistda' AND t.level = 'tambon' AND t.recorded_at = (
         SELECT MAX(recorded_at) FROM pm25_snapshots WHERE source = 'gistda' AND level = 'tambon'
       )
       ORDER BY CAST(t.area_code AS INTEGER)`
    )
    .all() as Array<{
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

  if (!provinceRow) {
    res.status(503).json({ error: 'ยังไม่มีข้อมูลในระบบ กรุณารอสักครู่' })
    return
  }

  const windRows = db
    .prepare(
      `SELECT amphoe_code, amphoe_name_th, lat, lng, wind_speed_10m, wind_direction_10m, temperature_2m, recorded_at
       FROM wind_snapshots
       WHERE recorded_at = (SELECT MAX(recorded_at) FROM wind_snapshots)
       ORDER BY amphoe_code`
    )
    .all() as Array<{
    amphoe_code: string
    amphoe_name_th: string
    lat: number
    lng: number
    wind_speed_10m: number
    wind_direction_10m: number
    temperature_2m: number | null
    recorded_at: string
  }>

  const hotspotCountRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM hotspot_events`)
    .get() as { cnt: number }

  const lastCollectorRun = db
    .prepare(`SELECT notes FROM collector_runs ORDER BY id DESC LIMIT 1`)
    .get() as { notes?: string } | undefined

  const [groundComparison, forecast] = await Promise.all([
    getGroundComparisonSnapshot(),
    fetchOpenMeteoHourly(provCentroid.lat, provCentroid.lng),
  ])

  const ts = Date.parse(provinceRow.dt)
  const dataAgeMinutes = Number.isFinite(ts)
    ? Math.max(0, Math.round((Date.now() - ts) / 60000))
    : 0

  res.json({
    source: lastCollectorRun?.notes?.includes('fallback')
      ? 'snapshot-fallback'
      : 'live-gistda',
    fetchedAt: new Date().toISOString(),
    province: provinceRow,
    amphoes,
    tambons,
    health: {
      validAmphoes: amphoes.length,
      validTambons: tambons.length,
      invalidRecordsSkipped: 0,
      dataTimestampIso: provinceRow.dt,
      dataAgeMinutes,
      isStale: dataAgeMinutes > 120,
    },
    groundComparison,
    openMeteo: forecast
      ? {
          latitude: provCentroid.lat,
          longitude: provCentroid.lng,
          currentPm25: forecast.currentPm25,
          currentPm10: forecast.currentPm10,
          currentTime: forecast.currentTime ?? provinceRow.dt,
          hourly: forecast.hourly,
          apiUrl: `${SERVER_ENV.openMeteo.airQualityBaseUrl}/air-quality`,
        }
      : null,
    windVectors: windRows,
    hotspotSummary: {
      configured: Boolean(SERVER_ENV.nasaFirms.mapKey),
      source: SERVER_ENV.nasaFirms.source,
      bbox: SERVER_ENV.nasaFirms.bbox,
      recentCount: hotspotCountRow.cnt,
    },
    guidance: buildPublicGuidance(provinceRow.pm25),
  })
})
