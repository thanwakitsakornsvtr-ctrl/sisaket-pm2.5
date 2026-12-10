import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LoginModal } from './components/LoginModal'
import {
  PublicHeader,
  WorkspaceSidebar,
  WorkspaceTopbar,
  type AppPage,
} from './components/Navbar'
import { ConfirmDialog } from './components/ui/ConfirmDialog'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import {
  ErrorState,
  LoadingSkeleton,
  PartialBanner,
} from './components/ui/PageState'
import { ENV } from './config/env'
import { RequireRole } from './guards/RequireRole'
import { PublicPortalPage } from './pages/PublicPortalPage'
import {
  agencyRepository,
  authRepository,
} from './services/agency/agencyRepository'
import {
  getStoredToken,
  isAbortError,
  setStoredToken,
  setUnauthorizedListener,
} from './services/client'
import {
  fetchSisaketGeoJson,
  fetchSisaketPm25Data,
} from './services/gistdaService'
import {
  fetchOpenMeteoComparison,
  fetchSisaketGroundSensors,
} from './services/verificationService'
import { publicRepository } from './services/public/publicRepository'
import type {
  AdminLevel,
  AgencyDashboardPayload,
  AuthUser,
  GistdaForecastPayload,
  GistdaHourlyRange,
  GroundSensorSite,
  LocationSelection,
  OpenMeteoComparison,
  PublicMethodologyPayload,
  SisaketDataset,
  SisaketGeoData,
} from './types/pm25'
import { getGeometryCentroid } from './utils/geo'
import {
  buildHashRoute,
  parseHashRoute,
  resolveAccessiblePage,
  syncHashParams,
} from './utils/urlState'

// Role-Isolated Lazy Chunks: Public portal never downloads Leaflet, Agency, or Admin code
const OverviewPage = lazy(() =>
  import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage }))
)
const MapPage = lazy(() =>
  import('./pages/MapPage').then((m) => ({ default: m.MapPage }))
)
const AgencyToolsPage = lazy(() =>
  import('./pages/AgencyToolsPage').then((m) => ({ default: m.AgencyToolsPage }))
)
const MethodologyPage = lazy(() =>
  import('./pages/MethodologyPage').then((m) => ({ default: m.MethodologyPage }))
)
const PublicMethodologyPage = lazy(() =>
  import('./pages/PublicMethodologyPage').then((m) => ({
    default: m.PublicMethodologyPage,
  }))
)
const PublicLearnPage = lazy(() =>
  import('./pages/PublicLearnPage').then((m) => ({
    default: m.PublicLearnPage,
  }))
)
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
)
const JsonInspectorPage = lazy(() =>
  import('./pages/JsonInspectorPage').then((m) => ({
    default: m.JsonInspectorPage,
  }))
)
const GistdaHistoryPage = lazy(() =>
  import('./pages/GistdaHistoryPage').then((m) => ({
    default: m.GistdaHistoryPage,
  }))
)
const GistdaMapHistoryPage = lazy(() =>
  import('./pages/GistdaMapHistoryPage').then((m) => ({
    default: m.GistdaMapHistoryPage,
  }))
)

const THEME_STORAGE_KEY = 'sisaket_pm25_theme'

function getInitialTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function App() {
  const initialRoute = useMemo(() => parseHashRoute(window.location.hash), [])

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [desktopCollapsed, setDesktopCollapsed] = useState(false)

  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const authUserRef = useRef<AuthUser | null>(authUser)
  authUserRef.current = authUser
  const [authChecked, setAuthChecked] = useState<boolean>(false)
  const [loginOpen, setLoginOpen] = useState<boolean>(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState<boolean>(false)
  const [sessionMessage, setSessionMessage] = useState<string | null>(null)
  const [intendedPage, setIntendedPage] = useState<AppPage | null>(null)

  const [activePage, setActivePage] = useState<AppPage>(initialRoute.page)
  const activePageRef = useRef<AppPage>(activePage)
  activePageRef.current = activePage
  const [publicAreaCode, setPublicAreaCode] = useState<string | null>(
    initialRoute.params.area ?? null
  )
  const [learnTopic, setLearnTopic] = useState<'pm' | 'wind' | 'daynight'>(
    initialRoute.params.topic === 'wind' || initialRoute.params.topic === 'daynight'
      ? initialRoute.params.topic
      : 'pm'
  )
  const [agencyTab, setAgencyTab] = useState<'alerts' | 'history' | 'hotspots'>(
    (initialRoute.params.tab as 'alerts' | 'history' | 'hotspots') || 'alerts'
  )
  const [adminTab, setAdminTab] = useState<'users' | 'system'>(
    (initialRoute.params.tab as 'users' | 'system') || 'users'
  )
  const [gistdaFilter, setGistdaFilter] = useState<{
    level: AdminLevel
    area: string
    range: GistdaHourlyRange
  }>(() => ({
    level:
      initialRoute.params.level === 'amphoe' || initialRoute.params.level === 'tambon'
        ? initialRoute.params.level
        : 'province',
    area: initialRoute.params.area ?? '',
    range:
      initialRoute.params.range === '24h' ||
      initialRoute.params.range === '7d' ||
      initialRoute.params.range === 'all'
        ? initialRoute.params.range
        : '48h',
  }))
  const [gistdaMapFilter, setGistdaMapFilter] = useState<{
    range: GistdaHourlyRange
    dt: string
  }>(() => ({
    range:
      initialRoute.params.range === '24h' ||
      initialRoute.params.range === '7d' ||
      initialRoute.params.range === 'all'
        ? initialRoute.params.range
        : '48h',
    dt: initialRoute.params.dt ?? '',
  }))

  const [dataset, setDataset] = useState<SisaketDataset | null>(null)
  const [geoData, setGeoData] = useState<SisaketGeoData | null>(null)
  const [groundSensors, setGroundSensors] = useState<GroundSensorSite[]>([])
  const [groundSource, setGroundSource] = useState<
    'live-cmuccdc' | 'snapshot-fallback' | undefined
  >(undefined)
  const [agencyData, setAgencyData] = useState<AgencyDashboardPayload | null>(
    null
  )
  const [agencyPartialError, setAgencyPartialError] = useState<string | null>(null)
  const [openMeteo, setOpenMeteo] = useState<OpenMeteoComparison | null>(null)
  const [openMeteoLoading, setOpenMeteoLoading] = useState<boolean>(false)
  const [gistdaForecast, setGistdaForecast] = useState<GistdaForecastPayload | null>(null)
  const [gistdaForecastLoading, setGistdaForecastLoading] = useState<boolean>(false)
  const [publicMethodology, setPublicMethodology] =
    useState<PublicMethodologyPayload | null>(null)
  const [publicMethLoading, setPublicMethLoading] = useState<boolean>(false)
  const [publicMethError, setPublicMethError] = useState<string | null>(null)

  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const [selection, setSelection] = useState<LocationSelection>({
    amphoeId: initialRoute.params.amphoe ? Number(initialRoute.params.amphoe) : null,
    tambonId: initialRoute.params.tambon ? Number(initialRoute.params.tambon) : null,
    searchQuery: '',
  })

  // Apply theme attribute to root HTML
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  // Global 401 session expiration listener
  useEffect(() => {
    setUnauthorizedListener(() => {
      authUserRef.current = null
      setAuthUser(null)
      setAgencyData(null)
      setSessionMessage('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง')
      setIntendedPage(activePage !== 'public' ? activePage : 'overview')
      setLoginOpen(true)
    })
    return () => setUnauthorizedListener(null)
  }, [activePage])

  // Check existing JWT session on startup
  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setAuthChecked(true)
      return
    }
    const controller = new AbortController()
    authRepository
      .me(controller.signal)
      .then((res) => {
        authUserRef.current = res.user
        setAuthUser(res.user)
        const parsed = parseHashRoute(window.location.hash)
        const resolved = resolveAccessiblePage(parsed.page, res.user)
        setActivePage(resolved.page === 'public' && window.location.hash === '' ? 'overview' : resolved.page)
      })
      .catch((err) => {
        if (isAbortError(err)) return
        setStoredToken(null)
        authUserRef.current = null
        setAuthUser(null)
      })
      .finally(() => setAuthChecked(true))
    return () => controller.abort()
  }, [])

  const handleChangePage = useCallback(
    (page: AppPage) => {
      if (!authUser && page !== 'public' && page !== 'learn' && page !== 'methodology') {
        setIntendedPage(page)
        setSessionMessage(null)
        setLoginOpen(true)
        return
      }
      setActivePage(page)
      if (page === 'public') {
        window.location.hash = buildHashRoute('public', { area: publicAreaCode })
      } else if (page === 'learn') {
        window.location.hash = buildHashRoute('learn', { topic: learnTopic })
      } else if (page === 'map' || page === 'overview') {
        window.location.hash = buildHashRoute(page, {
          amphoe: selection.amphoeId,
          tambon: selection.tambonId,
        })
      } else if (page === 'agency') {
        window.location.hash = buildHashRoute('agency', { tab: agencyTab })
      } else if (page === 'gistda-history') {
        window.location.hash = buildHashRoute('gistda-history', {
          level: gistdaFilter.level,
          area: gistdaFilter.area,
          range: gistdaFilter.range,
        })
      } else if (page === 'gistda-map-history') {
        window.location.hash = buildHashRoute('gistda-map-history', {
          range: gistdaMapFilter.range,
          dt: gistdaMapFilter.dt,
        })
      } else if (page === 'admin') {
        window.location.hash = buildHashRoute('admin', { tab: adminTab })
      } else {
        window.location.hash = buildHashRoute(page)
      }
    },
    [
      authUser,
      publicAreaCode,
      learnTopic,
      selection.amphoeId,
      selection.tambonId,
      agencyTab,
      gistdaFilter,
      gistdaMapFilter,
      adminTab,
    ]
  )

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute(window.location.hash)
      if (
        !authUserRef.current &&
        parsed.page !== 'public' &&
        parsed.page !== 'learn' &&
        parsed.page !== 'methodology'
      ) {
        setIntendedPage(parsed.page)
        setLoginOpen(true)
        setActivePage('public')
        return
      }
      setActivePage(parsed.page)
      if (parsed.page === 'public') {
        setPublicAreaCode(parsed.params.area ?? null)
      } else if (parsed.page === 'learn') {
        const t = parsed.params.topic
        setLearnTopic(t === 'wind' || t === 'daynight' ? t : 'pm')
      } else if (parsed.page === 'map' || parsed.page === 'overview') {
        setSelection((prev) => ({
          ...prev,
          amphoeId: parsed.params.amphoe ? Number(parsed.params.amphoe) : null,
          tambonId: parsed.params.tambon ? Number(parsed.params.tambon) : null,
        }))
      } else if (parsed.page === 'gistda-history') {
        const lv =
          parsed.params.level === 'amphoe' || parsed.params.level === 'tambon'
            ? parsed.params.level
            : 'province'
        const rg =
          parsed.params.range === '24h' ||
          parsed.params.range === '7d' ||
          parsed.params.range === 'all'
            ? parsed.params.range
            : '48h'
        setGistdaFilter({
          level: lv,
          area: parsed.params.area ?? '',
          range: rg,
        })
      } else if (parsed.page === 'gistda-map-history') {
        const rg =
          parsed.params.range === '24h' ||
          parsed.params.range === '7d' ||
          parsed.params.range === 'all'
            ? parsed.params.range
            : '48h'
        setGistdaMapFilter({
          range: rg,
          dt: parsed.params.dt ?? '',
        })
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Sync URL query params when selection changes inside logged-in views
  const handleGistdaFilterChange = useCallback(
    (next: { level: AdminLevel; area: string; range: GistdaHourlyRange }) => {
      setGistdaFilter((prev) =>
        prev.level === next.level &&
        prev.area === next.area &&
        prev.range === next.range
          ? prev
          : next
      )
      if (activePageRef.current === 'gistda-history') {
        syncHashParams('gistda-history', next)
      }
    },
    []
  )

  const handleGistdaMapFilterChange = useCallback(
    (next: { range: GistdaHourlyRange; dt: string }) => {
      setGistdaMapFilter((prev) =>
        prev.range === next.range && prev.dt === next.dt ? prev : next
      )
      if (activePageRef.current === 'gistda-map-history') {
        syncHashParams('gistda-map-history', next)
      }
    },
    []
  )

  const handleChangeSelection = useCallback(
    (next: LocationSelection) => {
      setSelection(next)
      if (activePage === 'map' || activePage === 'overview') {
        syncHashParams(activePage, {
          amphoe: next.amphoeId,
          tambon: next.tambonId,
        })
      }
    },
    [activePage]
  )

  const loadAgencySuite = useCallback(async () => {
    if (!authUser) return
    setLoading(true)
    setError(null)
    setAgencyPartialError(null)
    try {
      const geo = geoData ?? (await fetchSisaketGeoJson())
      if (!geoData) setGeoData(geo)

      const [pmData, sensorRes, agRes] = await Promise.all([
        fetchSisaketPm25Data(),
        fetchSisaketGroundSensors(geo),
        agencyRepository.dashboard().catch((err) => {
          setAgencyPartialError(
            err instanceof Error
              ? err.message
              : 'ไม่สามารถโหลดข้อมูลศูนย์เฝ้าระวังจากฐานข้อมูลได้'
          )
          return null
        }),
      ])

      setDataset(pmData)
      setGroundSensors(sensorRes.sites)
      setGroundSource(sensorRes.source)
      if (agRes) setAgencyData(agRes)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการโหลดข้อมูลระบบหน่วยงาน'
      )
    } finally {
      setLoading(false)
    }
  }, [authUser, geoData])

  useEffect(() => {
    if (authUser && activePage !== 'public') {
      void loadAgencySuite()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser, activePage === 'public'])

  const focusCentroid = useMemo(() => {
    if (!geoData) {
      return { lat: ENV.map.centerLat, lng: ENV.map.centerLng }
    }
    if (activePage === 'map') {
      if (selection.tambonId !== null) {
        const f = geoData.subdistricts.features.find(
          (item) => String(item.properties.code) === String(selection.tambonId)
        )
        if (f) return getGeometryCentroid(f.geometry)
      }
      if (selection.amphoeId !== null) {
        const f = geoData.districts.features.find(
          (item) => String(item.properties.code) === String(selection.amphoeId)
        )
        if (f) return getGeometryCentroid(f.geometry)
      }
    }
    const provFeature = geoData.province.features[0]
    return provFeature
      ? getGeometryCentroid(provFeature.geometry)
      : { lat: ENV.map.centerLat, lng: ENV.map.centerLng }
  }, [geoData, activePage, selection.amphoeId, selection.tambonId])

  useEffect(() => {
    if (!authUser || activePage === 'public') return
    let cancelled = false
    setOpenMeteoLoading(true)
    fetchOpenMeteoComparison(focusCentroid.lat, focusCentroid.lng)
      .then((res) => {
        if (!cancelled) setOpenMeteo(res)
      })
      .catch(() => {
        if (!cancelled) setOpenMeteo(null)
      })
      .finally(() => {
        if (!cancelled) setOpenMeteoLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authUser, activePage, focusCentroid.lat, focusCentroid.lng])

  useEffect(() => {
    if (!authUser || (activePage !== 'overview' && activePage !== 'map')) return
    const target: { level: AdminLevel; areaCode: string } =
      activePage === 'map' && selection.tambonId !== null
        ? { level: 'tambon', areaCode: String(selection.tambonId) }
        : activePage === 'map' && selection.amphoeId !== null
          ? { level: 'amphoe', areaCode: String(selection.amphoeId) }
          : { level: 'province', areaCode: String(ENV.province.code) }

    const controller = new AbortController()
    setGistdaForecastLoading(true)
    agencyRepository
      .gistdaForecast(target, controller.signal)
      .then((res) => setGistdaForecast(res))
      .catch((err) => {
        if (!isAbortError(err)) setGistdaForecast(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) setGistdaForecastLoading(false)
      })
    return () => controller.abort()
  }, [authUser, activePage, selection.amphoeId, selection.tambonId])

  const loadPublicMethodology = useCallback(async (signal?: AbortSignal) => {
    setPublicMethLoading(true)
    setPublicMethError(null)
    try {
      const data = await publicRepository.methodology(signal)
      setPublicMethodology(data)
    } catch (err) {
      if (isAbortError(err)) return
      setPublicMethError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถโหลดข้อมูลเส้นทางและแบบจำลองได้'
      )
    } finally {
      setPublicMethLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authChecked || authUser || activePage !== 'methodology') return
    const controller = new AbortController()
    void loadPublicMethodology(controller.signal)
    return () => controller.abort()
  }, [authChecked, authUser, activePage, loadPublicMethodology])

  const handleLogout = () => {
    setStoredToken(null)
    authUserRef.current = null
    setAuthUser(null)
    setAgencyData(null)
    setIntendedPage(null)
    setActivePage('public')
    window.location.hash = buildHashRoute('public', { area: publicAreaCode })
  }

  if (!authChecked) {
    return (
      <div className="app-shell">
        <LoadingSkeleton variant="portal" message="กำลังตรวจสอบสิทธิ์การใช้งาน..." />
      </div>
    )
  }

  const isPublicView =
    !authUser ||
    activePage === 'public' ||
    activePage === 'learn' ||
    (!authUser && activePage === 'methodology')

  const renderWorkspaceContent = () => {
    if (loading && !dataset) {
      return (
        <LoadingSkeleton
          variant={
            activePage === 'map' || activePage === 'gistda-map-history'
              ? 'map'
              : 'workspace'
          }
          message="กำลังโหลดข้อมูลระบบหน่วยงานจังหวัดศรีสะเกษ..."
        />
      )
    }

    if (error && !dataset) {
      return (
        <main className="page-container page-container-narrow">
          <ErrorState
            message={error}
            onRetry={() => void loadAgencySuite()}
            onBack={() => handleChangePage('public')}
            backLabel="กลับหน้าประชาชน"
          />
        </main>
      )
    }

    if (!dataset || !geoData) return null

    if (activePage === 'admin') {
      return (
        <RequireRole
          user={authUser}
          allowedRoles={['admin']}
          onGoHome={() => handleChangePage('overview')}
        >
          <AdminPage
            currentUserId={authUser!.id}
            onDataCollected={loadAgencySuite}
            initialTab={adminTab}
            onTabChange={(tab) => {
              setAdminTab(tab)
              syncHashParams('admin', { tab })
            }}
          />
        </RequireRole>
      )
    }

    if (activePage === 'json') {
      return (
        <RequireRole
          user={authUser}
          allowedRoles={['admin']}
          onGoHome={() => handleChangePage('overview')}
        >
          <JsonInspectorPage
            dataset={dataset}
            groundSensors={groundSensors}
            openMeteo={openMeteo}
            selection={selection}
            onChangeSelection={handleChangeSelection}
          />
        </RequireRole>
      )
    }

    if (activePage === 'overview') {
      return (
        <OverviewPage
          dataset={dataset}
          groundSensors={groundSensors}
          openMeteo={openMeteo}
          openMeteoLoading={openMeteoLoading}
          gistdaForecast={gistdaForecast}
          gistdaForecastLoading={gistdaForecastLoading}
          selectedAmphoeId={selection.amphoeId}
          onSelectAmphoe={(amphoeId) =>
            handleChangeSelection({ ...selection, amphoeId, tambonId: null })
          }
          onOpenOnMap={({ amphoeId, tambonId }) => {
            setSelection((prev) => ({ ...prev, amphoeId, tambonId }))
            setActivePage('map')
            window.location.hash = buildHashRoute('map', {
              amphoe: amphoeId,
              tambon: tambonId,
            })
          }}
        />
      )
    }

    if (activePage === 'map') {
      return (
        <MapPage
          dataset={dataset}
          geoData={geoData}
          groundSensors={groundSensors}
          groundComparison={agencyData?.groundComparison ?? null}
          windVectors={agencyData?.windVectors ?? []}
          hotspots={agencyData?.hotspots ?? []}
          hotspotConfigured={agencyData?.hotspotConfig.configured ?? false}
          openMeteo={openMeteo}
          openMeteoLoading={openMeteoLoading}
          gistdaForecast={gistdaForecast}
          gistdaForecastLoading={gistdaForecastLoading}
          selection={selection}
          onChangeSelection={handleChangeSelection}
        />
      )
    }

    if (activePage === 'agency') {
      return (
        <AgencyToolsPage
          agencyData={agencyData}
          onRefreshAgency={loadAgencySuite}
          initialTab={agencyTab}
          onTabChange={(tab) => {
            setAgencyTab(tab)
            syncHashParams('agency', { tab })
          }}
        />
      )
    }

    if (activePage === 'gistda-history') {
      return (
        <GistdaHistoryPage
          dataset={dataset}
          initialLevel={gistdaFilter.level}
          initialAreaCode={gistdaFilter.area || undefined}
          initialRange={gistdaFilter.range}
          onFilterChange={handleGistdaFilterChange}
        />
      )
    }

    if (activePage === 'gistda-map-history') {
      return (
        <GistdaMapHistoryPage
          geoData={geoData}
          initialRange={gistdaMapFilter.range}
          initialRecordedAt={gistdaMapFilter.dt || undefined}
          onFilterChange={handleGistdaMapFilterChange}
          onOpenLineChart={({ level, area, range }) => {
            setGistdaFilter({ level, area, range })
            setActivePage('gistda-history')
            window.location.hash = buildHashRoute('gistda-history', {
              level,
              area,
              range,
            })
          }}
        />
      )
    }

    return (
      <MethodologyPage
        dataset={dataset}
        groundSensors={groundSensors}
        groundSource={groundSource}
        groundComparison={agencyData?.groundComparison ?? null}
        openMeteo={openMeteo}
        openMeteoLoading={openMeteoLoading}
        windVectors={agencyData?.windVectors ?? []}
        hotspotSummary={{
          configured: agencyData?.hotspotConfig.configured ?? false,
          source: agencyData?.hotspotConfig.source ?? 'VIIRS_SNPP_NRT',
          bbox: agencyData?.hotspotConfig.bbox ?? '103.8,14.2,105.1,15.6',
          recentCount: agencyData?.hotspots.length ?? 0,
        }}
        userRole={authUser?.role ?? null}
        onNavigate={handleChangePage}
      />
    )
  }

  return (
    <ErrorBoundary onReset={() => void loadAgencySuite()}>
      {isPublicView ? (
        <div className="app-shell">
          <PublicHeader
            authUser={authUser}
            activePage={activePage}
            onNavigate={handleChangePage}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onOpenLogin={() => {
              setSessionMessage(null)
              setLoginOpen(true)
            }}
            onEnterWorkspace={() => handleChangePage('overview')}
          />

          {activePage === 'learn' ? (
            <Suspense
              fallback={
                <LoadingSkeleton
                  variant="workspace"
                  message="กำลังโหลดสื่อการเรียนรู้เรื่องฝุ่น..."
                />
              }
            >
              <PublicLearnPage
                initialTopic={learnTopic}
                onTopicChange={(topic) => {
                  setLearnTopic(topic)
                  if (activePage === 'learn') {
                    syncHashParams('learn', { topic })
                  }
                }}
              />
            </Suspense>
          ) : activePage === 'methodology' ? (
            <Suspense
              fallback={
                <LoadingSkeleton
                  variant="workspace"
                  message="กำลังโหลดแผนผังเส้นทางข้อมูล..."
                />
              }
            >
              {publicMethLoading && !publicMethodology ? (
                <LoadingSkeleton
                  variant="workspace"
                  message="กำลังโหลดข้อมูลจากดาวเทียม กรมควบคุมมลพิษ และ Open-Meteo..."
                />
              ) : publicMethError && !publicMethodology ? (
                <main className="page-container page-container-narrow">
                  <ErrorState
                    message={publicMethError}
                    onRetry={() => void loadPublicMethodology()}
                    onBack={() => handleChangePage('public')}
                    backLabel="กลับหน้าหลักประชาชน"
                  />
                </main>
              ) : publicMethodology ? (
                <PublicMethodologyPage
                  data={publicMethodology}
                  onRefresh={() => void loadPublicMethodology()}
                />
              ) : null}
            </Suspense>
          ) : (
            <PublicPortalPage
              initialAreaCode={publicAreaCode}
              onAreaCodeChange={(code) => {
                setPublicAreaCode(code)
                if (activePage === 'public') {
                  syncHashParams('public', { area: code })
                }
              }}
              onOpenMethodology={() => handleChangePage('methodology')}
            />
          )}
        </div>
      ) : (
        <div
          className={`workspace-shell ${
            activePage === 'map' || activePage === 'gistda-map-history'
              ? 'app-shell-map'
              : ''
          }`}
        >
          <WorkspaceSidebar
            activePage={activePage}
            onChangePage={handleChangePage}
            authUser={authUser!}
            onLogout={() => setLogoutConfirmOpen(true)}
            activeAlertCount={agencyData?.activeAlertCount ?? 0}
            mobileSidebarOpen={mobileSidebarOpen}
            onToggleMobileSidebar={setMobileSidebarOpen}
            desktopCollapsed={desktopCollapsed}
            onToggleDesktopCollapsed={() => setDesktopCollapsed((c) => !c)}
          />

          <div className="workspace-main">
            <WorkspaceTopbar
              activePage={activePage}
              source={dataset?.source}
              datetimeThai={dataset?.datetimeThai}
              health={dataset?.health}
              loading={loading}
              onRefresh={() => void loadAgencySuite()}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              mobileSidebarOpen={mobileSidebarOpen}
              onToggleMobileSidebar={setMobileSidebarOpen}
            />

            {agencyPartialError && activePage !== 'map' && (
              <div className="page-container" style={{ paddingBottom: 0, flex: 'none' }}>
                <PartialBanner
                  message={agencyPartialError}
                  onRetry={() => void loadAgencySuite()}
                />
              </div>
            )}

            <Suspense
              fallback={
                <LoadingSkeleton
                  variant={
                    activePage === 'map' || activePage === 'gistda-map-history'
                      ? 'map'
                      : 'workspace'
                  }
                  message="กำลังเปิดหน้าจอ..."
                />
              }
            >
              {renderWorkspaceContent()}
            </Suspense>
          </div>
        </div>
      )}

      <LoginModal
        open={loginOpen}
        sessionMessage={sessionMessage}
        onClose={() => {
          setLoginOpen(false)
          setSessionMessage(null)
        }}
        onSuccess={(user) => {
          authUserRef.current = user
          setAuthUser(user)
          setLoginOpen(false)
          setSessionMessage(null)
          const target = intendedPage ?? 'overview'
          setIntendedPage(null)
          const resolved = resolveAccessiblePage(target, user)
          setActivePage(resolved.page)
          window.location.hash = buildHashRoute(resolved.page)
        }}
      />
      <ConfirmDialog
        open={logoutConfirmOpen}
        tone="danger"
        title="ยืนยันการออกจากระบบ"
        description={`ต้องการออกจากระบบบัญชี “${authUser?.username ?? ''}” และกลับไปยังหน้าสำหรับประชาชนหรือไม่?`}
        confirmLabel="ออกจากระบบ"
        cancelLabel="อยู่ต่อ"
        onConfirm={() => {
          setLogoutConfirmOpen(false)
          handleLogout()
        }}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </ErrorBoundary>
  )
}

export default App
