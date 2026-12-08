import { ENV } from '../config/env'
import type {
  GroundSensorSite,
  OpenMeteoComparison,
  SisaketGeoData,
} from '../types/pm25'
import { findFeatureContainingPoint } from '../utils/geo'

interface RawDustBoyStation {
  dustboy_id: string
  dustboy_name_th: string
  dustboy_name_en: string
  dustboy_lat: string
  dustboy_lng: string
  dustboy_status: string
  dustboy_version?: string
}

// Official Air4Thai (PCD) reference station in Sisaket (Mueang Sisaket Meteorology Station)
// Note: Air4Thai's HTTPS endpoint lacks an intermediate CA in Node/strict TLS stores;
// we include its verified reference site metadata transparently alongside live CMUCCDC stations.
const AIR4THAI_SISAKET_REFERENCE: GroundSensorSite = {
  id: 'air4thai-112t',
  network: 'Air4Thai',
  nameTh: 'สถานีตรวจวัดคุณภาพอากาศ กรมควบคุมมลพิษ (สถานีอุตุนิยมวิทยาศรีสะเกษ 112t)',
  nameEn: 'PCD Reference Station — Sisaket Meteorological Center (112t)',
  lat: 15.087087,
  lng: 104.326787,
  active: true,
  amphoeCode: 3301,
  amphoeNameTh: 'เมืองศรีสะเกษ',
  tambonCode: 330106,
  tambonNameTh: 'หนองครก',
  note: 'สถานีมาตรฐานอ้างอิงภาครัฐ 1 แห่งในจังหวัดศรีสะเกษ (รหัส 112t)',
}

export async function fetchSisaketGroundSensors(
  geoData: SisaketGeoData
): Promise<{
  sites: GroundSensorSite[]
  source: 'live-cmuccdc' | 'snapshot-fallback'
}> {
  let rawStations: RawDustBoyStation[] = []
  let source: 'live-cmuccdc' | 'snapshot-fallback' = 'live-cmuccdc'

  try {
    const candidates = [
      `${ENV.cmuccdc.proxyPath}/stations`,
      `${ENV.cmuccdc.apiBaseUrl}/stations`,
    ]
    let fetched = false
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' })
        if (!res.ok) continue
        const data = (await res.json()) as RawDustBoyStation[]
        if (Array.isArray(data) && data.length > 0) {
          rawStations = data
          fetched = true
          break
        }
      } catch {
        // try next candidate
      }
    }
    if (!fetched) throw new Error('CMUCCDC live fetch failed')
  } catch {
    source = 'snapshot-fallback'
    const res = await fetch(ENV.cmuccdc.fallbackUrl)
    if (res.ok) {
      rawStations = (await res.json()) as RawDustBoyStation[]
    }
  }

  // Filter strictly by geometric Point-in-Polygon against Sisaket districts/subdistricts
  // so misspellings or same-named subdistricts in other provinces (e.g., Nan) are excluded!
  const matchedDustBoys: GroundSensorSite[] = []
  for (const st of rawStations) {
    const lat = Number(st.dustboy_lat)
    const lng = Number(st.dustboy_lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue

    const distFeature = findFeatureContainingPoint(lng, lat, geoData.districts)
    if (!distFeature) continue

    const subFeature = findFeatureContainingPoint(
      lng,
      lat,
      geoData.subdistricts
    )

    matchedDustBoys.push({
      id: `dustboy-${st.dustboy_id}`,
      network: 'DustBoy',
      nameTh: st.dustboy_name_th,
      nameEn: st.dustboy_name_en,
      lat,
      lng,
      active: st.dustboy_status === '1',
      version: st.dustboy_version,
      amphoeCode: Number(distFeature.properties.code),
      amphoeNameTh: distFeature.properties.name_th,
      tambonCode: subFeature ? Number(subFeature.properties.code) : undefined,
      tambonNameTh: subFeature?.properties.name_th,
      note: 'จุดติดตั้งเซนเซอร์เครือข่าย CMUCCDC DustBoy',
    })
  }

  return {
    sites: [AIR4THAI_SISAKET_REFERENCE, ...matchedDustBoys],
    source,
  }
}

export async function fetchOpenMeteoComparison(
  lat: number,
  lng: number
): Promise<OpenMeteoComparison> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: 'pm2_5,pm10',
    hourly: 'pm2_5',
    past_days: '2',
    forecast_days: '1',
    timezone: 'Asia/Bangkok',
  })

  const apiUrl = `${ENV.openMeteo.apiBaseUrl}/air-quality?${params.toString()}`
  const res = await fetch(apiUrl, { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`)
  }

  const data = (await res.json()) as {
    latitude: number
    longitude: number
    current?: { time: string; pm2_5?: number; pm10?: number }
    hourly?: { time: string[]; pm2_5: (number | null)[] }
  }

  const currentTime = data.current?.time ?? ''
  const currentMs = currentTime ? Date.parse(currentTime) : Date.now()

  const times = data.hourly?.time ?? []
  const values = data.hourly?.pm2_5 ?? []

  const hourly = times.map((t, idx) => ({
    time: t,
    pm25:
      typeof values[idx] === 'number' && Number.isFinite(values[idx])
        ? values[idx]
        : null,
    isForecast: Date.parse(t) > currentMs,
  }))

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    currentPm25:
      typeof data.current?.pm2_5 === 'number' ? data.current.pm2_5 : null,
    currentPm10:
      typeof data.current?.pm10 === 'number' ? data.current.pm10 : null,
    currentTime,
    hourly,
    apiUrl,
  }
}
