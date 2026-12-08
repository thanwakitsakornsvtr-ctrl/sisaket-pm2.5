import { apiRequest } from '../client'
import type {
  GeoCollection,
  PublicAreaPayload,
  PublicMapSummaryPayload,
  PublicMethodologyPayload,
  PublicSearchItem,
} from '../../types/pm25'

let cachedDistrictsGeo: GeoCollection | null = null

export const publicRepository = {
  overview: (signal?: AbortSignal) =>
    apiRequest<PublicAreaPayload>('/api/public/overview', { signal }),

  methodology: (signal?: AbortSignal) =>
    apiRequest<PublicMethodologyPayload>('/api/public/methodology', { signal }),

  area: (code: string, signal?: AbortSignal) =>
    apiRequest<PublicAreaPayload>(
      `/api/public/area/${encodeURIComponent(code)}`,
      { signal }
    ),

  locate: (lat: number, lng: number, signal?: AbortSignal) =>
    apiRequest<{
      insideSisaket: boolean
      detectedLabel?: string
      message?: string
      area: PublicAreaPayload | null
    }>(`/api/public/locate?lat=${lat}&lng=${lng}`, { signal }),

  search: (q: string, signal?: AbortSignal) =>
    apiRequest<{ results: PublicSearchItem[] }>(
      `/api/public/search?q=${encodeURIComponent(q)}`,
      { signal }
    ),

  mapSummary: (signal?: AbortSignal) =>
    apiRequest<PublicMapSummaryPayload>('/api/public/map-summary', { signal }),

  districtsGeo: async (signal?: AbortSignal): Promise<GeoCollection> => {
    if (cachedDistrictsGeo) return cachedDistrictsGeo
    const res = await fetch('/geojson/sisaket-districts.geojson', { signal })
    if (!res.ok) {
      throw new Error('ไม่สามารถโหลดขอบเขตอำเภอจังหวัดศรีสะเกษได้')
    }
    const geo = (await res.json()) as GeoCollection
    cachedDistrictsGeo = geo
    return geo
  },
}
