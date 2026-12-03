import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { LoginModal } from './components/LoginModal'
import { Navbar, type AppPage } from './components/Navbar'
import { ENV } from './config/env'
import { AdminPage } from './pages/AdminPage'
import { AgencyToolsPage } from './pages/AgencyToolsPage'
import { JsonInspectorPage } from './pages/JsonInspectorPage'
import { MapPage } from './pages/MapPage'
import { MethodologyPage } from './pages/MethodologyPage'
import { OverviewPage } from './pages/OverviewPage'
import { PublicPortalPage } from './pages/PublicPortalPage'
import {
  agencyApi,
  authApi,
  getStoredToken,
  setStoredToken,
} from './services/apiClient'
import {
  fetchSisaketGeoJson,
  fetchSisaketPm25Data,
} from './services/gistdaService'
import {
  fetchOpenMeteoComparison,
  fetchSisaketGroundSensors,
} from './services/verificationService'
import type {
  AgencyDashboardPayload,
  AuthUser,
  GroundSensorSite,
  LocationSelection,
  OpenMeteoComparison,
  SisaketDataset,
  SisaketGeoData,
} from './types/pm25'
import { getGeometryCentroid } from './utils/geo'

function getPageFromHash(user: AuthUser | null): AppPage {
  if (!user) return 'public'
  const h = window.location.hash
  if (h === '#/public') return 'public'
  if (h === '#/map') return 'map'
  if (h === '#/agency') return 'agency'
  if (h === '#/json') return 'json'
  if (h === '#/methodology') return 'methodology'
  if (h === '#/admin' && user.role === 'admin') return 'admin'
  return 'overview'
}

export function App() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authChecked, setAuthChecked] = useState<boolean>(false)
  const [loginOpen, setLoginOpen] = useState<boolean>(false)

  const [activePage, setActivePage] = useState<AppPage>('public')
  const [dataset, setDataset] = useState<SisaketDataset | null>(null)
  const [geoData, setGeoData] = useState<SisaketGeoData | null>(null)
  const [groundSensors, setGroundSensors] = useState<GroundSensorSite[]>([])
  const [groundSource, setGroundSource] = useState<
    'live-cmuccdc' | 'snapshot-fallback' | undefined
  >(undefined)
  const [agencyData, setAgencyData] = useState<AgencyDashboardPayload | null>(
    null
  )
  const [openMeteo, setOpenMeteo] = useState<OpenMeteoComparison | null>(null)
  const [openMeteoLoading, setOpenMeteoLoading] = useState<boolean>(false)

  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const [selection, setSelection] = useState<LocationSelection>({
    amphoeId: null,
    tambonId: null,
    searchQuery: '',
  })

  // Check existing JWT session on startup
  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setAuthChecked(true)
      return
    }
    authApi
      .me()
      .then((res) => {
        setAuthUser(res.user)
        setActivePage(getPageFromHash(res.user))
      })
      .catch(() => {
        setStoredToken(null)
        setAuthUser(null)
      })
      .finally(() => setAuthChecked(true))
  }, [])

  const handleChangePage = (page: AppPage) => {
    if (!authUser && page !== 'public') {
      setLoginOpen(true)
      return
    }
    if (page === 'admin' && authUser?.role !== 'admin') return
    setActivePage(page)
    window.location.hash = `#/${page}`
  }

  useEffect(() => {
    const onHashChange = () => setActivePage(getPageFromHash(authUser))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [authUser])

  const loadAgencySuite = useCallback(async () => {
    if (!authUser) return
    setLoading(true)
    setError(null)
    try {
      const geo = geoData ?? (await fetchSisaketGeoJson())
      if (!geoData) setGeoData(geo)

      const [pmData, sensorRes, agRes] = await Promise.all([
        fetchSisaketPm25Data(),
        fetchSisaketGroundSensors(geo),
        agencyApi.dashboard().catch(() => null),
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
    if (authUser) {
      void loadAgencySuite()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser])

  // Centroid for Open-Meteo comparison in logged-in views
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
    if (!authUser) return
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
  }, [authUser, focusCentroid.lat, focusCentroid.lng])

  const handleLogout = () => {
    setStoredToken(null)
    setAuthUser(null)
    setAgencyData(null)
    setActivePage('public')
    window.location.hash = '#/public'
  }

  if (!authChecked) {
    return (
      <div className="app-shell">
        <div className="loading-screen">
          <Loader2 size={32} className="spin" color="#0284c7" />
        </div>
      </div>
    )
  }

  return (
    <div className={`app-shell ${activePage === 'map' ? 'app-shell-map' : ''}`}>
      <Navbar
        activePage={activePage}
        onChangePage={handleChangePage}
        authUser={authUser}
        onOpenLogin={() => setLoginOpen(true)}
        onLogout={handleLogout}
        activeAlertCount={agencyData?.activeAlertCount ?? 0}
        source={dataset?.source}
        datetimeThai={dataset?.datetimeThai}
        health={dataset?.health}
        loading={loading}
        onRefresh={() => void loadAgencySuite()}
      />

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(user) => {
          setAuthUser(user)
          setLoginOpen(false)
          setActivePage('overview')
          window.location.hash = '#/overview'
        }}
      />

      {/* Public View (No Login Required) */}
      {!authUser || activePage === 'public' ? (
        <PublicPortalPage />
      ) : loading && !dataset ? (
        <div className="loading-screen">
          <Loader2 size={36} className="spin" color="#0284c7" />
          <div style={{ fontWeight: 600 }}>
            กำลังโหลดข้อมูลระบบหน่วยงานจังหวัดศรีสะเกษ...
          </div>
        </div>
      ) : error && !dataset ? (
        <div className="loading-screen">
          <AlertCircle size={38} color="#dc2626" />
          <div style={{ fontWeight: 700, color: '#dc2626' }}>{error}</div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void loadAgencySuite()}
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      ) : dataset && geoData ? (
        activePage === 'overview' ? (
          <OverviewPage
            dataset={dataset}
            groundSensors={groundSensors}
            openMeteo={openMeteo}
            openMeteoLoading={openMeteoLoading}
            selectedAmphoeId={selection.amphoeId}
            onSelectAmphoe={(amphoeId) =>
              setSelection((prev) => ({
                ...prev,
                amphoeId,
                tambonId: null,
              }))
            }
            onOpenOnMap={({ amphoeId, tambonId }) => {
              setSelection((prev) => ({
                ...prev,
                amphoeId,
                tambonId,
              }))
              handleChangePage('map')
            }}
          />
        ) : activePage === 'map' ? (
          <MapPage
            dataset={dataset}
            geoData={geoData}
            groundSensors={groundSensors}
            windVectors={agencyData?.windVectors ?? []}
            hotspots={agencyData?.hotspots ?? []}
            hotspotConfigured={agencyData?.hotspotConfig.configured ?? false}
            openMeteo={openMeteo}
            openMeteoLoading={openMeteoLoading}
            selection={selection}
            onChangeSelection={setSelection}
          />
        ) : activePage === 'agency' ? (
          <AgencyToolsPage
            agencyData={agencyData}
            onRefreshAgency={loadAgencySuite}
          />
        ) : activePage === 'json' ? (
          <JsonInspectorPage
            dataset={dataset}
            groundSensors={groundSensors}
            openMeteo={openMeteo}
            selection={selection}
            onChangeSelection={setSelection}
          />
        ) : activePage === 'admin' && authUser.role === 'admin' ? (
          <AdminPage
            currentUserId={authUser.id}
            onDataCollected={loadAgencySuite}
          />
        ) : (
          <MethodologyPage
            dataset={dataset}
            groundSensors={groundSensors}
            groundSource={groundSource}
          />
        )
      ) : null}
    </div>
  )
}

export default App
