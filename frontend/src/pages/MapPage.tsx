import { useMemo, useRef, useState } from 'react'
import { PanelRightOpen } from 'lucide-react'
import { ENV } from '../config/env'
import { MapControlHud, type BoundaryMode } from '../features/map/components/MapControlHud'
import { MapDetailDrawer } from '../features/map/components/MapDetailDrawer'
import { MapLegend } from '../features/map/components/MapLegend'
import { useLeafletMap } from '../features/map/hooks/useLeafletMap'
import { useMapLayers } from '../features/map/hooks/useMapLayers'
import type {
  GroundSensorSite,
  HotspotEvent,
  LocationSelection,
  OpenMeteoComparison,
  SisaketDataset,
  SisaketGeoData,
  WindVector,
} from '../types/pm25'

interface MapPageProps {
  dataset: SisaketDataset
  geoData: SisaketGeoData
  groundSensors: GroundSensorSite[]
  windVectors?: WindVector[]
  hotspots?: HotspotEvent[]
  hotspotConfigured?: boolean
  openMeteo: OpenMeteoComparison | null
  openMeteoLoading: boolean
  selection: LocationSelection
  onChangeSelection: (next: LocationSelection) => void
}

const AMPHOE_TAMBON_ZOOM_THRESHOLD = ENV.map.tambonZoomThreshold

export function MapPage({
  dataset,
  geoData,
  groundSensors,
  windVectors = [],
  hotspots = [],
  hotspotConfigured = false,
  openMeteo,
  openMeteoLoading,
  selection,
  onChangeSelection,
}: MapPageProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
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
    windVectors,
    hotspots,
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

  return (
    <div className="map-page-wrapper">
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
        />

        <MapLegend
          showSensors={showSensors}
          showHotspots={showHotspots}
          hotspotCount={hotspots.length}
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
            selection={selection}
            onChangeSelection={onChangeSelection}
            onZoomToProvince={handleZoomToProvince}
            onClose={() => setShowInspector(false)}
          />
        ) : (
          <button
            type="button"
            className="btn"
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              zIndex: 800,
              boxShadow: 'var(--shadow-popover)',
            }}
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
