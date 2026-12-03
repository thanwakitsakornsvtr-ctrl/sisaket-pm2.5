import { ENV } from '../config/env'
import type {
  AmphoePm25,
  DataHealthReport,
  DateTimeInfo,
  GeoCollection,
  ProvincePm25,
  SisaketDataset,
  SisaketGeoData,
  TambonPm25,
} from '../types/pm25'

export const GISTDA_BASE_URL = ENV.gistda.apiBaseUrl

export interface RawEndpointResult {
  endpointPath: string
  publicUrl: string
  proxyUrl: string
  usedUrl: string
  durationMs: number
  payload: unknown
}

export interface GistdaResponse<T> {
  status: number
  errMsg: string | null
  data?: T[]
  datetimeThai?: DateTimeInfo
  datetimeEng?: DateTimeInfo
}

function isValidPmReading(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function computeFreshness(dtIso: string): {
  dataAgeMinutes: number
  isStale: boolean
} {
  const ts = Date.parse(dtIso)
  if (!Number.isFinite(ts)) {
    return { dataAgeMinutes: 0, isStale: true }
  }
  const ageMin = Math.max(0, Math.round((Date.now() - ts) / 60000))
  return {
    dataAgeMinutes: ageMin,
    isStale: ageMin > ENV.gistda.staleThresholdMinutes,
  }
}

async function fetchJsonWithFallback<T>(paths: string[]): Promise<{
  data: T
  usedUrl: string
}> {
  let lastErr: unknown
  for (const url of paths) {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${url}`)
      }
      const data = (await res.json()) as T
      return { data, usedUrl: url }
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr ?? new Error('All endpoints failed')
}

async function fetchGistdaEndpoint<T>(
  endpointPath: string
): Promise<GistdaResponse<T>> {
  const candidates = [
    `${ENV.gistda.proxyPath}/${endpointPath}`,
    `${ENV.gistda.apiBaseUrl}/${endpointPath}`,
  ]
  const { data: json } = await fetchJsonWithFallback<GistdaResponse<T>>(candidates)
  if (!json.data || !Array.isArray(json.data)) {
    throw new Error(`Invalid GISTDA payload for ${endpointPath}`)
  }
  return json
}

export async function fetchRawGistdaEndpoint(
  endpointPath: string
): Promise<RawEndpointResult> {
  const proxyUrl = `${ENV.gistda.proxyPath}/${endpointPath}`
  const publicUrl = `${ENV.gistda.apiBaseUrl}/${endpointPath}`
  const start = performance.now()
  const { data: payload, usedUrl } = await fetchJsonWithFallback<unknown>([
    proxyUrl,
    publicUrl,
  ])
  const durationMs = Math.round(performance.now() - start)
  return {
    endpointPath,
    publicUrl,
    proxyUrl,
    usedUrl,
    durationMs,
    payload,
  }
}

async function runInBatches<T, R>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = []
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize)
    const chunkResults = await Promise.all(chunk.map(worker))
    results.push(...chunkResults)
  }
  return results
}

function validateAndBuildDataset(raw: {
  source: SisaketDataset['source']
  datetimeThai?: DateTimeInfo
  datetimeEng?: DateTimeInfo
  province?: ProvincePm25
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
}): SisaketDataset {
  let invalidRecordsSkipped = 0

  const validAmphoes = raw.amphoes
    .filter((a) => {
      const ok = isValidPmReading(a.pm25) && Number.isFinite(a.ap_idn)
      if (!ok) invalidRecordsSkipped++
      return ok
    })
    .sort((a, b) => a.ap_idn - b.ap_idn)

  const validTambons = raw.tambons
    .filter((t) => {
      const ok = isValidPmReading(t.pm25) && Number.isFinite(t.tb_idn)
      if (!ok) invalidRecordsSkipped++
      return ok
    })
    .sort((a, b) => a.tb_idn - b.tb_idn)

  const fallbackAvg =
    validAmphoes.length > 0
      ? validAmphoes.reduce((sum, a) => sum + a.pm25, 0) / validAmphoes.length
      : 0
  const fallbackAvg24 =
    validAmphoes.length > 0
      ? validAmphoes.reduce((sum, a) => sum + a.pm25Avg24hr, 0) /
        validAmphoes.length
      : 0

  const province: ProvincePm25 =
    raw.province && isValidPmReading(raw.province.pm25)
      ? raw.province
      : {
          pv_idn: ENV.province.code,
          pv_tn: ENV.province.nameTh,
          pv_en: ENV.province.nameEn,
          pm25: fallbackAvg,
          pm25Avg24hr: fallbackAvg24,
          dt: validAmphoes[0]?.dt ?? new Date().toISOString(),
        }

  const dataTimestampIso = province.dt || validAmphoes[0]?.dt || ''
  const { dataAgeMinutes, isStale } = computeFreshness(dataTimestampIso)

  const health: DataHealthReport = {
    validAmphoes: validAmphoes.length,
    validTambons: validTambons.length,
    invalidRecordsSkipped,
    dataTimestampIso,
    dataAgeMinutes,
    isStale,
  }

  return {
    source: raw.source,
    fetchedAt: new Date().toISOString(),
    datetimeThai: raw.datetimeThai,
    datetimeEng: raw.datetimeEng,
    province,
    amphoes: validAmphoes,
    tambons: validTambons,
    health,
  }
}

export async function fetchSisaketPm25Data(): Promise<SisaketDataset> {
  const provinceCode = ENV.province.code
  try {
    const [provResp, ampResp] = await Promise.all([
      fetchGistdaEndpoint<ProvincePm25>('getPm25byProvince'),
      fetchGistdaEndpoint<AmphoePm25>(
        `getPm25byAmphoe?pv_idn=${provinceCode}`
      ),
    ])

    const sisaketProvince = provResp.data?.find(
      (p) => Number(p.pv_idn) === provinceCode
    )

    const amphoes = ampResp.data ?? []
    if (amphoes.length === 0) {
      throw new Error('No province amphoe records returned from GISTDA')
    }

    const tambonChunks = await runInBatches(
      amphoes,
      ENV.gistda.batchSize,
      async (amp) => {
        const res = await fetchGistdaEndpoint<
          Omit<TambonPm25, 'ap_idn' | 'ap_tn' | 'ap_en'>
        >(`getPm25byTambon?ap_idn=${amp.ap_idn}`)
        return (res.data ?? []).map((tb) => ({
          ...tb,
          ap_idn: amp.ap_idn,
          ap_tn: amp.ap_tn,
          ap_en: amp.ap_en,
        }))
      }
    )

    return validateAndBuildDataset({
      source: 'live-gistda',
      datetimeThai: ampResp.datetimeThai ?? provResp.datetimeThai,
      datetimeEng: ampResp.datetimeEng ?? provResp.datetimeEng,
      province: sisaketProvince,
      amphoes,
      tambons: tambonChunks.flat(),
    })
  } catch (err) {
    console.warn('Live GISTDA fetch failed, using snapshot fallback:', err)
    const snapRes = await fetch(ENV.gistda.snapshotFallbackUrl)
    if (!snapRes.ok) {
      throw new Error(
        `ไม่สามารถโหลดข้อมูล PM2.5 ทั้งจาก GISTDA API และ Snapshot (${ENV.gistda.snapshotFallbackUrl}) ได้`
      )
    }
    const snap = (await snapRes.json()) as {
      datetimeThai?: DateTimeInfo
      datetimeEng?: DateTimeInfo
      province?: ProvincePm25
      amphoes: AmphoePm25[]
      tambons: TambonPm25[]
    }
    return validateAndBuildDataset({
      source: 'snapshot-fallback',
      ...snap,
    })
  }
}

export async function fetchSisaketGeoJson(): Promise<SisaketGeoData> {
  const [provRes, distRes, subRes] = await Promise.all([
    fetch(ENV.geojson.provinceUrl),
    fetch(ENV.geojson.districtsUrl),
    fetch(ENV.geojson.subdistrictsUrl),
  ])

  if (!provRes.ok || !distRes.ok || !subRes.ok) {
    throw new Error(
      `ไม่สามารถโหลดไฟล์แผนที่ GeoJSON ของจังหวัด${ENV.province.nameTh}ได้`
    )
  }

  const [province, districts, subdistricts] = (await Promise.all([
    provRes.json(),
    distRes.json(),
    subRes.json(),
  ])) as [GeoCollection, GeoCollection, GeoCollection]

  return { province, districts, subdistricts }
}
