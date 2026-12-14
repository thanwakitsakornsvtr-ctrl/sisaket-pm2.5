import type {
  AuthUser,
  GistdaHourlyRange,
  MapSourceMode,
  MapTimeMode,
} from '../types/pm25'

export type AppPage =
  | 'public'
  | 'learn'
  | 'manual'
  | 'overview'
  | 'map'
  | 'agency'
  | 'agency-manual'
  | 'gistda-history'
  | 'methodology'
  | 'admin'
  | 'json'

export interface HashRouteState {
  page: AppPage
  params: Record<string, string>
}

export interface MapRouteState {
  source: MapSourceMode
  mode: MapTimeMode
  range: GistdaHourlyRange
  dt: string
}

const VALID_PAGES: AppPage[] = [
  'public',
  'learn',
  'manual',
  'overview',
  'map',
  'agency',
  'agency-manual',
  'gistda-history',
  'methodology',
  'admin',
  'json',
]

const VALID_MAP_SOURCES: MapSourceMode[] = [
  'all',
  'gistda',
  'air4thai',
  'dustboy',
  'open-meteo',
  'nasa-firms',
]

export function parseHashRoute(rawHash: string): HashRouteState {
  const cleaned = rawHash.replace(/^#\/?/, '')
  const [rawPath, rawQuery = ''] = cleaned.split('?')

  const sp = new URLSearchParams(rawQuery)
  const params: Record<string, string> = {}
  sp.forEach((value, key) => {
    if (value !== '') params[key] = value
  })

  // Legacy alias: normalize #/gistda-map-history?... directly into unified #/map history mode
  if (rawPath === 'gistda-map-history') {
    return {
      page: 'map',
      params: {
        ...params,
        source: 'gistda',
        mode: 'history',
      },
    }
  }

  const candidate = (rawPath || 'public') as AppPage
  const page: AppPage = VALID_PAGES.includes(candidate) ? candidate : 'public'

  return { page, params }
}

export function parseMapRouteParams(
  params: Record<string, string>
): MapRouteState {
  const isHistory =
    params.mode === 'history' || Boolean(params.dt) || Boolean(params.range)
  const source: MapSourceMode = isHistory
    ? 'gistda'
    : VALID_MAP_SOURCES.includes(params.source as MapSourceMode)
      ? (params.source as MapSourceMode)
      : 'all'
  const range: GistdaHourlyRange =
    params.range === '24h' ||
    params.range === '7d' ||
    params.range === 'all'
      ? params.range
      : '48h'

  return {
    source,
    mode: isHistory ? 'history' : 'live',
    range,
    dt: params.dt ?? '',
  }
}

export function buildHashRoute(
  page: AppPage,
  params?: Record<string, string | number | null | undefined>
): string {
  const sp = new URLSearchParams()
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        sp.set(k, String(v))
      }
    }
  }
  const qs = sp.toString()
  return qs ? `#/${page}?${qs}` : `#/${page}`
}

const OFFICER_ONLY_PAGES: AppPage[] = [
  'overview',
  'map',
  'agency',
  'agency-manual',
  'gistda-history',
]

const ADMIN_ONLY_PAGES: AppPage[] = ['admin', 'json']

export function getDefaultWorkspacePage(user: AuthUser): AppPage {
  return user.role === 'admin' ? 'admin' : 'overview'
}

export function canAccessPage(page: AppPage, user: AuthUser | null): boolean {
  if (page === 'public' || page === 'learn' || page === 'methodology' || page === 'manual') return true
  if (!user) return false
  if (ADMIN_ONLY_PAGES.includes(page)) return user.role === 'admin'
  if (OFFICER_ONLY_PAGES.includes(page)) return user.role === 'user'
  return true
}

export function resolveAccessiblePage(
  requested: AppPage,
  user: AuthUser | null
): { page: AppPage; restricted: boolean } {
  if (requested === 'public' || requested === 'learn' || requested === 'methodology' || requested === 'manual') {
    return { page: requested, restricted: false }
  }
  if (!user) return { page: 'public', restricted: false }
  if (ADMIN_ONLY_PAGES.includes(requested) && user.role !== 'admin') {
    return { page: requested, restricted: true }
  }
  if (OFFICER_ONLY_PAGES.includes(requested) && user.role !== 'user') {
    return { page: requested, restricted: true }
  }
  return { page: requested, restricted: false }
}

export function syncHashParams(
  page: AppPage,
  params: Record<string, string | number | null | undefined>,
  replace = true
) {
  const nextHash = buildHashRoute(page, params)
  if (window.location.hash === nextHash) return
  if (replace) {
    window.history.replaceState(null, '', nextHash)
  } else {
    window.location.hash = nextHash
  }
}
