import type { AuthUser } from '../types/pm25'

export type AppPage =
  | 'public'
  | 'learn'
  | 'overview'
  | 'map'
  | 'agency'
  | 'gistda-history'
  | 'gistda-map-history'
  | 'methodology'
  | 'admin'
  | 'json'

export interface HashRouteState {
  page: AppPage
  params: Record<string, string>
}

const VALID_PAGES: AppPage[] = [
  'public',
  'learn',
  'overview',
  'map',
  'agency',
  'gistda-history',
  'gistda-map-history',
  'methodology',
  'admin',
  'json',
]

export function parseHashRoute(rawHash: string): HashRouteState {
  const cleaned = rawHash.replace(/^#\/?/, '')
  const [rawPath, rawQuery = ''] = cleaned.split('?')
  const candidate = (rawPath || 'public') as AppPage
  const page: AppPage = VALID_PAGES.includes(candidate) ? candidate : 'public'

  const sp = new URLSearchParams(rawQuery)
  const params: Record<string, string> = {}
  sp.forEach((value, key) => {
    if (value !== '') params[key] = value
  })

  return { page, params }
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

export function canAccessPage(page: AppPage, user: AuthUser | null): boolean {
  if (page === 'public' || page === 'learn' || page === 'methodology') return true
  if (!user) return false
  if (page === 'admin' || page === 'json') return user.role === 'admin'
  return true
}

export function resolveAccessiblePage(
  requested: AppPage,
  user: AuthUser | null
): { page: AppPage; restricted: boolean } {
  if (requested === 'public' || requested === 'learn' || requested === 'methodology') {
    return { page: requested, restricted: false }
  }
  if (!user) return { page: 'public', restricted: false }
  if ((requested === 'admin' || requested === 'json') && user.role !== 'admin') {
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
