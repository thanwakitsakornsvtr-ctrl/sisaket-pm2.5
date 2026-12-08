import https from 'node:https'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { locatePointInSisaket } from '../utils/geo.js'

export type HotspotScope = 'sisaket' | 'thailand' | 'world'

export interface HotspotItem {
  id: string
  acq_date: string
  acq_time: string
  acq_datetime: string
  lat: number
  lng: number
  confidence: string
  frp: number | null
  satellite: string
  amphoe_code: string
  amphoe_name_th: string
  tambon_code: string
  tambon_name_th: string
}

export interface HotspotsPageResponse {
  scope: HotspotScope
  configured: boolean
  source: string
  bbox: string
  page: number
  limit: number
  total: number
  totalPages: number
  fetchedAt: string
  items: HotspotItem[]
}

const SCOPE_CONFIG: Record<HotspotScope, { bbox: string; days: number }> = {
  sisaket: { bbox: SERVER_ENV.nasaFirms.bbox, days: 2 },
  thailand: { bbox: '97.3,5.6,105.7,20.5', days: 2 },
  world: { bbox: 'world', days: 1 },
}

const CACHE_TTL_MS = 5 * 60 * 1000
const scopeCache = new Map<
  HotspotScope,
  { expiresAt: number; fetchedAt: string; source: string; items: HotspotItem[] }
>()

export async function fetchNasaCsvWithFallback(
  bbox: string,
  days: number,
  timeoutMs = 15000
): Promise<{ csv: string; sourceUsed: string }> {
  const candidates = Array.from(
    new Set([
      SERVER_ENV.nasaFirms.source,
      'VIIRS_NOAA20_NRT',
      'VIIRS_NOAA21_NRT',
      'MODIS_NRT',
    ])
  )
  let lastCsv = ''
  let lastSource = candidates[0]
  for (const src of candidates) {
    try {
      const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${SERVER_ENV.nasaFirms.mapKey}/${src}/${bbox}/${days}`
      const csv = await fetchTextIpv4(url, timeoutMs)
      const lines = csv.trim().split(/\r?\n/)
      lastCsv = csv
      lastSource = src
      if (lines.length >= 2) {
        return { csv, sourceUsed: src }
      }
    } catch {
      // try next satellite source
    }
  }
  return { csv: lastCsv, sourceUsed: lastSource }
}

export function fetchTextIpv4(url: string, timeoutMs = 15000): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { family: 4, timeout: timeoutMs }, (res) => {
      if ((res.statusCode ?? 500) >= 400) {
        res.resume()
        reject(new Error(`HTTP ${res.statusCode}`))
        return
      }
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => {
        body += chunk
      })
      res.on('end', () => resolve(body))
    })
    req.on('timeout', () => req.destroy(new Error('Request timeout')))
    req.on('error', reject)
  })
}

function parseNasaCsv(
  csvText: string,
  scope: HotspotScope
): HotspotItem[] {
  const lines = csvText.trim().split(/\r?\n/)
  if (lines.length < 2) return []

  const headers = lines[0].split(',')
  const idx = (col: string) => headers.indexOf(col)
  const iLat = idx('latitude')
  const iLng = idx('longitude')
  const iDate = idx('acq_date')
  const iTime = idx('acq_time')
  const iConf = idx('confidence')
  const iFrp = idx('frp')
  const iSat = idx('satellite')

  const items: HotspotItem[] = []
  const maxItems = scope === 'world' ? 5000 : 2000

  for (let i = 1; i < lines.length && items.length < maxItems; i++) {
    const cols = lines[i].split(',')
    const lat = Number(cols[iLat])
    const lng = Number(cols[iLng])
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue

    const acqDate = cols[iDate] || ''
    const acqTime = (cols[iTime] || '0000').padStart(4, '0')
    const acqDatetime = `${acqDate}T${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)}:00Z`
    const frpVal = Number(cols[iFrp])
    const sat = cols[iSat] || SERVER_ENV.nasaFirms.source
    const loc = scope === 'sisaket' ? locatePointInSisaket(lat, lng) : null

    items.push({
      id: `${acqDate}-${acqTime}-${lat.toFixed(4)}-${lng.toFixed(4)}-${i}`,
      acq_date: acqDate,
      acq_time: acqTime,
      acq_datetime: acqDatetime,
      lat,
      lng,
      confidence: cols[iConf] || '',
      frp: Number.isFinite(frpVal) ? frpVal : null,
      satellite: sat,
      amphoe_code: loc?.district.code ?? '',
      amphoe_name_th:
        loc?.district.name_th ??
        (scope === 'sisaket' ? 'พื้นที่ใกล้เคียงศรีสะเกษ' : ''),
      tambon_code: loc?.subdistrict?.code ?? '',
      tambon_name_th: loc?.subdistrict?.name_th ?? '',
    })
  }

  items.sort((a, b) => b.acq_datetime.localeCompare(a.acq_datetime))
  return items
}

export async function getHotspotsByScope(
  scope: HotspotScope,
  page = 1,
  limit = 20
): Promise<HotspotsPageResponse> {
  const cfg = SCOPE_CONFIG[scope]
  const safePage = Math.max(1, Math.floor(page))
  const safeLimit = Math.min(50, Math.max(5, Math.floor(limit)))

  if (!SERVER_ENV.nasaFirms.mapKey) {
    return {
      scope,
      configured: false,
      source: SERVER_ENV.nasaFirms.source,
      bbox: cfg.bbox,
      page: safePage,
      limit: safeLimit,
      total: 0,
      totalPages: 1,
      fetchedAt: new Date().toISOString(),
      items: [],
    }
  }

  let entry = scopeCache.get(scope)
  if (!entry || entry.expiresAt <= Date.now()) {
    let items: HotspotItem[] = []
    let sourceUsed: string = SERVER_ENV.nasaFirms.source
    if (scope === 'sisaket') {
      const db = getDb()
      const dbRows = db
        .prepare(
          `SELECT id, acq_date, acq_time, acq_datetime, lat, lng, confidence, frp, satellite, amphoe_code, amphoe_name_th, tambon_code, tambon_name_th
           FROM hotspot_events
           ORDER BY acq_datetime DESC LIMIT 1000`
        )
        .all() as Array<Omit<HotspotItem, 'id'> & { id: number }>

      if (dbRows.length > 0) {
        items = dbRows.map((r) => ({ ...r, id: String(r.id) }))
      } else {
        const res = await fetchNasaCsvWithFallback(cfg.bbox, cfg.days, 15000)
        items = parseNasaCsv(res.csv, scope)
        sourceUsed = res.sourceUsed
      }
    } else {
      const res = await fetchNasaCsvWithFallback(cfg.bbox, cfg.days, 20000)
      items = parseNasaCsv(res.csv, scope)
      sourceUsed = res.sourceUsed
    }

    entry = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      fetchedAt: new Date().toISOString(),
      source: sourceUsed,
      items,
    }
    scopeCache.set(scope, entry)
  }

  const total = entry.items.length
  const totalPages = Math.max(1, Math.ceil(total / safeLimit))
  const clampedPage = Math.min(safePage, totalPages)
  const start = (clampedPage - 1) * safeLimit
  const pagedItems = entry.items.slice(start, start + safeLimit)

  return {
    scope,
    configured: true,
    source: entry.source,
    bbox: cfg.bbox,
    page: clampedPage,
    limit: safeLimit,
    total,
    totalPages,
    fetchedAt: entry.fetchedAt,
    items: pagedItems,
  }
}
