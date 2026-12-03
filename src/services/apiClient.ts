import type {
  AdminStatusReport,
  AdminUserRecord,
  AgencyDashboardPayload,
  AlertLog,
  AuthUser,
  HistoryPoint,
  PublicAreaPayload,
  PublicSearchItem,
  UserRole,
  WatchlistRule,
} from '../types/pm25'

const TOKEN_STORAGE_KEY = 'sisaket_pm25_auth_token'

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  withAuth = false
): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (withAuth) {
    const token = getStoredToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const res = await fetch(path, { ...options, headers, cache: 'no-store' })
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(errBody.error || `HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => apiRequest<{ user: AuthUser }>('/api/auth/me', {}, true),
}

export const publicApi = {
  overview: () => apiRequest<PublicAreaPayload>('/api/public/overview'),
  area: (code: string) =>
    apiRequest<PublicAreaPayload>(`/api/public/area/${encodeURIComponent(code)}`),
  locate: (lat: number, lng: number) =>
    apiRequest<{
      insideSisaket: boolean
      detectedLabel?: string
      message?: string
      area: PublicAreaPayload | null
    }>(`/api/public/locate?lat=${lat}&lng=${lng}`),
  search: (q: string) =>
    apiRequest<{ results: PublicSearchItem[] }>(
      `/api/public/search?q=${encodeURIComponent(q)}`
    ),
}

export const agencyApi = {
  dashboard: () =>
    apiRequest<AgencyDashboardPayload>('/api/agency/dashboard', {}, true),
  history: (areaCode: string, range: '24h' | '7d' | '30d') =>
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
      {},
      true
    ),
  watchlist: () =>
    apiRequest<{ rules: WatchlistRule[]; alerts: AlertLog[] }>(
      '/api/agency/watchlist',
      {},
      true
    ),
  createWatchlist: (payload: {
    areaLevel: 'province' | 'amphoe' | 'tambon'
    areaCode: string
    areaNameTh: string
    thresholdPm25: number
    consecutiveHours: number
  }) =>
    apiRequest<{ id: number }>(
      '/api/agency/watchlist',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  deleteWatchlist: (id: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/agency/watchlist/${id}`,
      { method: 'DELETE' },
      true
    ),
  ackAlert: (id: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/agency/alerts/${id}/ack`,
      { method: 'POST' },
      true
    ),
  downloadCsv: async (level: 'amphoe' | 'tambon') => {
    const token = getStoredToken()
    const res = await fetch(`/api/agency/export/csv?level=${level}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new Error('ไม่สามารถดาวน์โหลด CSV ได้')
    const blob = await res.blob()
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

export const adminApi = {
  users: () =>
    apiRequest<{ users: AdminUserRecord[] }>('/api/admin/users', {}, true),
  createUser: (payload: {
    username: string
    password: string
    role: UserRole
    fullName: string
    organization: string
  }) =>
    apiRequest<{ id: number }>(
      '/api/admin/users',
      { method: 'POST', body: JSON.stringify(payload) },
      true
    ),
  updateUser: (
    id: number,
    payload: {
      fullName?: string
      organization?: string
      role?: UserRole
      isActive?: boolean
      password?: string
    }
  ) =>
    apiRequest<{ ok: boolean }>(
      `/api/admin/users/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      true
    ),
  deleteUser: (id: number) =>
    apiRequest<{ ok: boolean }>(
      `/api/admin/users/${id}`,
      { method: 'DELETE' },
      true
    ),
  status: () => apiRequest<AdminStatusReport>('/api/admin/status', {}, true),
  collectNow: () =>
    apiRequest<{
      status: string
      pm25Rows: number
      windRows: number
      hotspotRows: number
      notes: string
    }>('/api/admin/collect-now', { method: 'POST' }, true),
}
