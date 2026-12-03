import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { LocationFilterBar } from './components/LocationFilterBar'
import { Navbar, type AppPage } from './components/Navbar'
import { CardListPage } from './pages/CardListPage'
import { JsonInspectorPage } from './pages/JsonInspectorPage'
import { MapPage } from './pages/MapPage'
import {
  fetchSisaketGeoJson,
  fetchSisaketPm25Data,
} from './services/gistdaService'
import type {
  LocationSelection,
  SimulationConfig,
  SisaketDataset,
  SisaketGeoData,
} from './types/pm25'
import { SIMULATION_PRESETS } from './utils/aqi'

function getInitialPageFromHash(): AppPage {
  if (window.location.hash === '#/map') return 'map'
  if (window.location.hash === '#/json') return 'json'
  return 'cards'
}

export function App() {
  const [activePage, setActivePage] = useState<AppPage>(getInitialPageFromHash)
  const [dataset, setDataset] = useState<SisaketDataset | null>(null)
  const [geoData, setGeoData] = useState<SisaketGeoData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const [selection, setSelection] = useState<LocationSelection>({
    amphoeId: null,
    tambonId: null,
    searchQuery: '',
  })

  const [showSimPanel, setShowSimPanel] = useState<boolean>(false)
  const [simulation, setSimulation] = useState<SimulationConfig>(
    SIMULATION_PRESETS[0]
  )

  const handleChangePage = (page: AppPage) => {
    setActivePage(page)
    window.location.hash =
      page === 'map' ? '#/map' : page === 'json' ? '#/json' : '#/cards'
  }

  useEffect(() => {
    const onHashChange = () => setActivePage(getInitialPageFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const loadAllData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [pmData, geo] = await Promise.all([
        fetchSisaketPm25Data(),
        geoData ? Promise.resolve(geoData) : fetchSisaketGeoJson(),
      ])
      setDataset(pmData)
      setGeoData(geo)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการโหลดข้อมูล PM2.5'
      )
    } finally {
      setLoading(false)
    }
  }, [geoData])

  useEffect(() => {
    void loadAllData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={`app-shell ${activePage === 'map' ? 'app-shell-map' : ''}`}>
      <Navbar
        activePage={activePage}
        onChangePage={handleChangePage}
        source={dataset?.source}
        datetimeThai={dataset?.datetimeThai}
        loading={loading}
        onRefresh={() => void loadAllData()}
        simulation={simulation}
        showSimPanel={showSimPanel}
        onToggleSimPanel={() => setShowSimPanel((v) => !v)}
        onChangeSimulation={setSimulation}
      />

      {dataset && (
        <LocationFilterBar
          amphoes={dataset.amphoes}
          tambons={dataset.tambons}
          selection={selection}
          onChange={setSelection}
          showSearch={activePage === 'cards'}
        />
      )}

      {loading && !dataset ? (
        <div className="loading-screen">
          <Loader2 size={36} className="spin" color="#0284c7" />
          <div style={{ fontWeight: 600 }}>
            กำลังดึงข้อมูล PM2.5 จาก GISTDA และแผนที่ GeoJSON จังหวัดศรีสะเกษ...
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            (จังหวัด 1 • อำเภอ 22 • ตำบล 206)
          </div>
        </div>
      ) : error && !dataset ? (
        <div className="loading-screen">
          <AlertCircle size={38} color="#dc2626" />
          <div style={{ fontWeight: 700, color: '#dc2626' }}>{error}</div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void loadAllData()}
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      ) : dataset && geoData ? (
        activePage === 'cards' ? (
          <CardListPage
            dataset={dataset}
            selection={selection}
            simulation={simulation}
            onChangeSelection={setSelection}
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
            selection={selection}
            simulation={simulation}
            onChangeSelection={setSelection}
          />
        ) : (
          <JsonInspectorPage dataset={dataset} selection={selection} />
        )
      ) : null}
    </div>
  )
}

export default App
