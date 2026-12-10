import { useMemo, useRef, useState } from 'react'
import { Flame, Globe, Layers, PanelRightOpen, Radio, Satellite, Wind } from 'lucide-react'
import { ENV } from '../config/env'
import { MapControlHud, type BoundaryMode } from '../features/map/components/MapControlHud'
import { MapDetailDrawer } from '../features/map/components/MapDetailDrawer'
import { MapLegend } from '../features/map/components/MapLegend'
import { useLeafletMap } from '../features/map/hooks/useLeafletMap'
import { useMapLayers } from '../features/map/hooks/useMapLayers'
import type {
  GistdaForecastPayload,
  GroundComparisonPayload,
  GroundSensorSite,
  HotspotEvent,
  LocationSelection,
  MapSourceMode,
  OpenMeteoComparison,
  SisaketDataset,
  SisaketGeoData,
  WindVector,
} from '../types/pm25'

interface MapPageProps {
  dataset: SisaketDataset
  geoData: SisaketGeoData
  groundSensors: GroundSensorSite[]
  groundComparison?: GroundComparisonPayload | null
  windVectors?: WindVector[]
  hotspots?: HotspotEvent[]
  hotspotConfigured?: boolean
  openMeteo: OpenMeteoComparison | null
  openMeteoLoading: boolean
  gistdaForecast?: GistdaForecastPayload | null
  gistdaForecastLoading?: boolean
  selection: LocationSelection
  onChangeSelection: (next: LocationSelection) => void
}

const AMPHOE_TAMBON_ZOOM_THRESHOLD = ENV.map.tambonZoomThreshold

export function MapPage({
  dataset,
  geoData,
  groundSensors,
  groundComparison = null,
  windVectors = [],
  hotspots = [],
  hotspotConfigured = false,
  openMeteo,
  openMeteoLoading,
  gistdaForecast = null,
  gistdaForecastLoading = false,
  selection,
  onChangeSelection,
}: MapPageProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const [mapSource, setMapSource] = useState<MapSourceMode>('all')
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>('auto')
  const [showSensors, setShowSensors] = useState<boolean>(true)
  const [showWind, setShowWind] = useState<boolean>(true)
  const [showHotspots, setShowHotspots] = useState<boolean>(true)
  const [showInspector, setShowInspector] = useState<boolean>(
    () => selection.amphoeId !== null || selection.tambonId !== null
  )

  const {
    mapRef,
    provinceLayerRef,
    currentZoom,
    zoomToProvinceBounds,
    zoomToMinZoom,
  } = useLeafletMap(mapContainerRef, geoData, selection)

  const effectiveLayer: 'amphoe' | 'tambon' =
    boundaryMode === 'auto'
      ? currentZoom >= AMPHOE_TAMBON_ZOOM_THRESHOLD
        ? 'tambon'
        : 'amphoe'
      : boundaryMode

  const amphoeMap = useMemo(() => {
    const m = new Map<string, (typeof dataset.amphoes)[number]>()
    for (const a of dataset.amphoes) m.set(String(a.ap_idn), a)
    return m
  }, [dataset.amphoes])

  const tambonMap = useMemo(() => {
    const m = new Map<string, (typeof dataset.tambons)[number]>()
    for (const t of dataset.tambons) m.set(String(t.tb_idn), t)
    return m
  }, [dataset.tambons])

  useMapLayers({
    mapRef,
    provinceLayerRef,
    effectiveLayer,
    geoData,
    amphoeMap,
    tambonMap,
    groundSensors,
    groundComparison,
    windVectors,
    hotspots,
    mapSource,
    showSensors,
    showWind,
    showHotspots,
    selection,
    onSelectArea: (next) => {
      setShowInspector(true)
      onChangeSelection(next)
    },
  })

  const handleZoomToProvince = () => {
    onChangeSelection({ ...selection, amphoeId: null, tambonId: null })
    zoomToProvinceBounds()
  }

  const selectedAmphoe = selection.amphoeId
    ? dataset.amphoes.find((a) => a.ap_idn === selection.amphoeId)
    : undefined
  const selectedTambon = selection.tambonId
    ? dataset.tambons.find((t) => t.tb_idn === selection.tambonId)
    : undefined

  const sensorsInSelection = useMemo(() => {
    if (selection.tambonId !== null) {
      return groundSensors.filter((s) => s.tambonCode === selection.tambonId)
    }
    if (selection.amphoeId !== null) {
      return groundSensors.filter((s) => s.amphoeCode === selection.amphoeId)
    }
    return groundSensors
  }, [groundSensors, selection.amphoeId, selection.tambonId])

  const districtTambons = useMemo(() => {
    if (!selection.amphoeId) return []
    return dataset.tambons
      .filter((t) => t.ap_idn === selection.amphoeId)
      .sort((a, b) => b.pm25 - a.pm25)
  }, [dataset.tambons, selection.amphoeId])

  const air4thaiCount = groundSensors.filter((s) => s.network === 'Air4Thai').length
  const dustboyCount = groundSensors.filter((s) => s.network === 'DustBoy').length
  const air4thaiPm25 = groundComparison?.air4thai?.pm25 ?? null
  const dustboyLiveCount = groundComparison?.dustboy?.liveReadingCount ?? 0

  const sourceTabs: Array<{
    id: MapSourceMode
    label: string
    meta: string
    icon: typeof Layers
  }> = [
    {
      id: 'all',
      label: 'รวมทั้งหมด',
      meta: 'ทุกแหล่งข้อมูล',
      icon: Layers,
    },
    {
      id: 'gistda',
      label: 'GISTDA',
      meta: `${dataset.amphoes.length} อ. / ${dataset.tambons.length} ต.`,
      icon: Satellite,
    },
    {
      id: 'air4thai',
      label: 'Air4Thai (คพ.)',
      meta:
        air4thaiPm25 !== null
          ? `${air4thaiPm25.toFixed(1)} µg/m³`
          : `${air4thaiCount} สถานี`,
      icon: Radio,
    },
    {
      id: 'dustboy',
      label: 'DustBoy',
      meta:
        dustboyLiveCount > 0
          ? `${dustboyCount} จุด (สด ${dustboyLiveCount})`
          : `${dustboyCount} จุด`,
      icon: Globe,
    },
    {
      id: 'open-meteo',
      label: 'Open-Meteo',
      meta:
        openMeteo?.currentPm25 !== null && openMeteo?.currentPm25 !== undefined
          ? `ลม ${windVectors.length} อ. • ${openMeteo.currentPm25.toFixed(1)} µg/m³`
          : `ลม ${windVectors.length} อ.`,
      icon: Wind,
    },
    {
      id: 'nasa-firms',
      label: 'NASA FIRMS',
      meta: hotspotConfigured ? `${hotspots.length} จุดความร้อน` : 'ยังไม่ใส่คีย์',
      icon: Flame,
    },
  ]

  return (
    <div className="map-page-wrapper">
      <div className="map-source-bar" role="tablist" aria-label="เลือกแผนที่ตามแหล่งข้อมูล">
        <span className="map-source-bar-label">แผนที่ตามแหล่งข้อมูล</span>
        <div className="map-source-tabs">
          {sourceTabs.map((tab) => {
            const Icon = tab.icon
            const active = mapSource === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-source={tab.id}
                aria-selected={active}
                className={`map-source-tab ${active ? 'active' : ''}`}
                onClick={() => setMapSource(tab.id)}
              >
                <span className="map-source-tab-icon">
                  <Icon size={14} />
                </span>
                <span className="map-source-tab-title">{tab.label}</span>
                <span className="map-source-tab-meta">{tab.meta}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="map-canvas-container">
        <div ref={mapContainerRef} className="map-leaflet-mount" />

        <MapControlHud
          currentZoom={currentZoom}
          effectiveLayer={effectiveLayer}
          boundaryMode={boundaryMode}
          onChangeBoundaryMode={setBoundaryMode}
          amphoes={dataset.amphoes}
          selectedAmphoeId={selection.amphoeId}
          onSelectAmphoe={(amphoeId) => {
            if (amphoeId === null) {
              handleZoomToProvince()
            } else {
              setShowInspector(true)
              onChangeSelection({ ...selection, amphoeId, tambonId: null })
            }
          }}
          onZoomToProvince={handleZoomToProvince}
          onZoomToTambonLevel={() => zoomToMinZoom(10.75)}
          showSensors={showSensors}
          onToggleSensors={setShowSensors}
          sensorCount={groundSensors.length}
          showWind={showWind}
          onToggleWind={setShowWind}
          windCount={windVectors.length}
          showHotspots={showHotspots}
          onToggleHotspots={setShowHotspots}
          hotspotCount={hotspots.length}
          hotspotConfigured={hotspotConfigured}
          mapSource={mapSource}
        />

        <MapLegend
          mapSource={mapSource}
          showSensors={showSensors}
          showHotspots={showHotspots}
          hotspotCount={hotspots.length}
          air4thaiPm25={air4thaiPm25}
          dustboyLiveCount={dustboyLiveCount}
          openMeteoPm25={openMeteo?.currentPm25 ?? null}
        />

        {showInspector ? (
          <MapDetailDrawer
            dataset={dataset}
            selectedAmphoe={selectedAmphoe}
            selectedTambon={selectedTambon}
            sensorsInSelection={sensorsInSelection}
            districtTambons={districtTambons}
            openMeteo={openMeteo}
            openMeteoLoading={openMeteoLoading}
            gistdaForecast={gistdaForecast}
            gistdaForecastLoading={gistdaForecastLoading}
            selection={selection}
            onChangeSelection={onChangeSelection}
            onZoomToProvince={handleZoomToProvince}
            onClose={() => setShowInspector(false)}
          />
        ) : (
          <button
            type="button"
            className="btn map-inspector-toggle-btn"
            onClick={() => setShowInspector(true)}
          >
            <PanelRightOpen size={15} />
            แสดงข้อมูลพื้นที่
          </button>
        )}
      </div>
    </div>
  )
}
