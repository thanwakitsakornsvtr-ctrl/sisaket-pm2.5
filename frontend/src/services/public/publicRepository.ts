import { apiRequest } from '../client'
import type { PublicAreaPayload, PublicSearchItem } from '../../types/pm25'

export const publicRepository = {
  overview: (signal?: AbortSignal) =>
    apiRequest<PublicAreaPayload>('/api/public/overview', { signal }),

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
}
