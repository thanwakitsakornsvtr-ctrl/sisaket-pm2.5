import { apiRequest, fetchBlobWithAuth } from '../client'
import type {
  AgencyDashboardPayload,
  AlertLog,
  AuthUser,
  HistoryPoint,
  HotspotScope,
  HotspotsPagePayload,
  WatchlistRule,
} from '../../types/pm25'

export const authRepository = {
  login: (username: string, password: string) =>
    apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  me: (signal?: AbortSignal) =>
    apiRequest<{ user: AuthUser }>('/api/auth/me', { withAuth: true, signal }),
}

export const agencyRepository = {
  dashboard: (signal?: AbortSignal) =>
    apiRequest<AgencyDashboardPayload>('/api/agency/dashboard', {
      withAuth: true,
      signal,
    }),

  history: (
    areaCode: string,
    range: '24h' | '7d' | '30d',
    signal?: AbortSignal
  ) =>
    apiRequest<{
      areaCode: string
      range: string
      points?: HistoryPoint[]
      daily?: HistoryPoint[]
      monthly?: Array<{
        month: string
        avg_pm25: number
        max_pm25: number
        samples: number
      }>
    }>(
      `/api/agency/history?areaCode=${encodeURIComponent(areaCode)}&range=${range}`,
      { withAuth: true, signal }
    ),

  watchlist: (signal?: AbortSignal) =>
    apiRequest<{ rules: WatchlistRule[]; alerts: AlertLog[] }>(
      '/api/agency/watchlist',
      { withAuth: true, signal }
    ),

  createWatchlist: (payload: {
    areaLevel: 'province' | 'amphoe' | 'tambon'
    areaCode: string
    areaNameTh: string
    thresholdPm25: number
    consecutiveHours: number
  }) =>
    apiRequest<{ id: number }>('/api/agency/watchlist', {
      method: 'POST',
      body: JSON.stringify(payload),
      withAuth: true,
    }),

  deleteWatchlist: (id: number) =>
    apiRequest<{ ok: boolean }>(`/api/agency/watchlist/${id}`, {
      method: 'DELETE',
      withAuth: true,
    }),

  hotspots: (
    scope: HotspotScope = 'sisaket',
    page = 1,
    limit = 20,
    signal?: AbortSignal
  ) =>
    apiRequest<HotspotsPagePayload>(
      `/api/agency/hotspots?scope=${encodeURIComponent(scope)}&page=${page}&limit=${limit}`,
      { withAuth: true, signal }
    ),

  ackAlert: (id: number) =>
    apiRequest<{ ok: boolean }>(`/api/agency/alerts/${id}/ack`, {
      method: 'POST',
      withAuth: true,
    }),

  downloadCsv: async (level: 'amphoe' | 'tambon') => {
    const blob = await fetchBlobWithAuth(`/api/agency/export/csv?level=${level}`)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sisaket-pm25-${level}-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  },
}
