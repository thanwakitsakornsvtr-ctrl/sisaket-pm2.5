import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Clock,
  Flame,
  Globe,
  Layers,
  PanelRightOpen,
  Radio,
  Satellite,
  Wind,
} from 'lucide-react'
import { ENV } from '../config/env'
import { GistdaTimeScrubberDock } from '../features/map/components/GistdaTimeScrubberDock'
import { MapControlHud, type BoundaryMode } from '../features/map/components/MapControlHud'
import { MapDetailDrawer } from '../features/map/components/MapDetailDrawer'
import { MapLegend } from '../features/map/components/MapLegend'
import { useGistdaMapHistory } from '../features/map/hooks/useGistdaMapHistory'
import { useLeafletMap } from '../features/map/hooks/useLeafletMap'
import { useMapLayers } from '../features/map/hooks/useMapLayers'
import type {
  AdminLevel,
  DensityStyleMode,
  GistdaForecastPayload,
  GistdaHourlyRange,
  GroundComparisonPayload,
  GroundSensorSite,
  HotspotEvent,
  HotspotTimeWindow,
  LocationSelection,
  MapSourceMode,
  MapTimeMode,
  OpenMeteoComparison,
  SisaketDataset,
  SisaketGeoData,
  WindVector,
} from '../types/pm25'
import { filterHotspotsByWindow } from '../utils/hotspot'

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
  initialMapSource?: MapSourceMode
  initialTimeMode?: MapTimeMode
  initialHistoryRange?: GistdaHourlyRange
  initialHistoryDt?: string
  onMapUrlStateChange?: (params: {
    source: MapSourceMode
    mode: MapTimeMode
    range: GistdaHourlyRange
    dt: string
  }) => void
  onOpenLineChart?: (params: {
    level: AdminLevel
    area: string
    range: GistdaHourlyRange
  }) => void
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
  initialMapSource = 'all',
  initialTimeMode = 'live',
  initialHistoryRange = '48h',
  initialHistoryDt = '',
  onMapUrlStateChange,
  onOpenLineChart,
}: MapPageProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const [mapSource, setMapSource] = useState<MapSourceMode>(initialMapSource)
  const [timeMode, setTimeMode] = useState<MapTimeMode>(initialTimeMode)
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>(
    initialTimeMode === 'history' ? 'tambon' : 'auto'
  )
  const [densityMode, setDensityMode] = useState<DensityStyleMode>(
    initialTimeMode === 'history' ? 'density' : 'aqi'
  )
  const [fillOpacity, setFillOpacity] = useState<number>(0.58)
  const [showSensors, setShowSensors] = useState<boolean>(true)
  const [showWind, setShowWind] = useState<boolean>(true)
  const [showHotspots, setShowHotspots] = useState<boolean>(true)
  const [hotspotWindow, setHotspotWindow] = useState<HotspotTimeWindow>('all')
  const [showInspector, setShowInspector] = useState<boolean>(
    () =>
      selection.amphoeId !== null ||
      selection.tambonId !== null ||
      initialTimeMode === 'history'
  )

  // Keep source / mode synced when route changes externally (e.g. Back/Forward or redirected legacy link)
  useEffect(() => {
    setMapSource(initialMapSource)
  }, [initialMapSource])

  useEffect(() => {
    setTimeMode(initialTimeMode)
    if (initialTimeMode === 'history') {
      setDensityMode('density')
      setShowInspector(true)
    }
  }, [initialTimeMode])

  const historyMode = timeMode === 'history'
  const allowInspector = mapSource === 'all' || mapSource === 'gistda'
  const inspectorVisible = allowInspector && showInspector

  const history = useGistdaMapHistory({
    enabled: historyMode,
    initialRange: initialHistoryRange,
    initialRecordedAt: initialHistoryDt,
  })

  const {
    mapRef,
    provinceLayerRef,
    currentZoom,
    zoomToProvinceBounds,
    zoomToMinZoom,
  } = useLeafletMap(mapContainerRef, geoData, selection)

  // Default NASA FIRMS hotspot view to province-wide overview whenever entering that source
  const prevMapSourceRef = useRef<MapSourceMode | null>(null)
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const onChangeSelectionRef = useRef(onChangeSelection)
  onChangeSelectionRef.current = onChangeSelection
  const zoomToProvinceRef = useRef(zoomToProvinceBounds)
  zoomToProvinceRef.current = zoomToProvinceBounds

  useEffect(() => {
    const enteringFirms =
      mapSource === 'nasa-firms' && prevMapSourceRef.current !== 'nasa-firms'
    prevMapSourceRef.current = mapSource
    if (!enteringFirms) return

    setBoundaryMode('auto')
    const curSel = selectionRef.current
    if (curSel.amphoeId !== null || curSel.tambonId !== null) {
      onChangeSelectionRef.current({
        ...curSel,
        amphoeId: null,
        tambonId: null,
      })
    }
    zoomToProvinceRef.current()
  }, [mapSource])

  // Sync map URL state cleanly whenever mode/source/history filter changes
  const onUrlSyncRef = useRef(onMapUrlStateChange)
  onUrlSyncRef.current = onMapUrlStateChange
  const lastUrlSigRef = useRef<string>('')

  useEffect(() => {
    const dtToSync = historyMode ? history.selectedDt : ''
    const rangeToSync = historyMode ? history.range : initialHistoryRange
    if (historyMode && !dtToSync) return
    const sig = `${mapSource}|${timeMode}|${rangeToSync}|${dtToSync}`
    if (lastUrlSigRef.current === sig) return
    lastUrlSigRef.current = sig
    onUrlSyncRef.current?.({
      source: mapSource,
      mode: timeMode,
      range: rangeToSync,
      dt: dtToSync,
    })
  }, [
    mapSource,
    timeMode,
    historyMode,
    history.range,
    history.selectedDt,
    initialHistoryRange,
  ])

  const effectiveLayer: 'amphoe' | 'tambon' =
    boundaryMode === 'auto'
      ? currentZoom >= AMPHOE_TAMBON_ZOOM_THRESHOLD
        ? 'tambon'
        : 'amphoe'
      : boundaryMode

  // Active dataset switches seamlessly between Live and selected Historical GISTDA snapshot
  const activeDataset = useMemo<SisaketDataset>(() => {
    if (!historyMode || !history.snapshot) return dataset
    const snap = history.snapshot
    const fallbackProvPm =
      snap.province?.pm25 ??
      snap.summary.avgPm25 ??
      history.currentHourOption?.pm25 ??
      dataset.province.pm25
    const fallbackProvAvg24 =
      snap.province?.pm25Avg24hr ??
      history.currentHourOption?.pm25Avg24h ??
      dataset.province.pm25Avg24hr

    return {
      ...dataset,
      province: snap.province ?? {
        ...dataset.province,
        pm25: fallbackProvPm,
        pm25Avg24hr: fallbackProvAvg24,
        dt: snap.recordedAt,
      },
      amphoes: snap.amphoes.length > 0 ? snap.amphoes : dataset.amphoes,
      tambons: snap.tambons.length > 0 ? snap.tambons : dataset.tambons,
    }
  }, [historyMode, history.snapshot, history.currentHourOption, dataset])

  const amphoeMap = useMemo(() => {
    const m = new Map<string, (typeof activeDataset.amphoes)[number]>()
    for (const a of activeDataset.amphoes) m.set(String(a.ap_idn), a)
    return m
  }, [activeDataset.amphoes])

  const tambonMap = useMemo(() => {
    const m = new Map<string, (typeof activeDataset.tambons)[number]>()
    for (const t of activeDataset.tambons) m.set(String(t.tb_idn), t)
    return m
  }, [activeDataset.tambons])

  const filteredHotspots = useMemo(
    () => filterHotspotsByWindow(hotspots, hotspotWindow),
    [hotspots, hotspotWindow]
  )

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
    hotspots: filteredHotspots,
    mapSource,
    historyMode,
    densityMode,
    fillOpacity,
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

  const handleSelectSourceTab = (tabId: MapSourceMode) => {
    setMapSource(tabId)
    if (tabId !== 'gistda' && timeMode === 'history') {
      setTimeMode('live')
      setDensityMode('aqi')
    }
  }

  const handleSwitchTimeMode = (nextMode: MapTimeMode) => {
    if (nextMode === timeMode) return
    setTimeMode(nextMode)
    if (nextMode === 'history') {
      setMapSource('gistda')
      setDensityMode('density')
      setShowInspector(true)
    } else {
      setDensityMode('aqi')
    }
  }

  const selectedAmphoe = selection.amphoeId
    ? activeDataset.amphoes.find((a) => a.ap_idn === selection.amphoeId)
    : undefined
  const selectedTambon = selection.tambonId
    ? activeDataset.tambons.find((t) => t.tb_idn === selection.tambonId)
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
    return activeDataset.tambons
      .filter((t) => t.ap_idn === selection.amphoeId)
      .sort((a, b) => b.pm25 - a.pm25)
  }, [activeDataset.tambons, selection.amphoeId])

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
      meta: `${activeDataset.amphoes.length} อ. / ${activeDataset.tambons.length} ต.`,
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
      meta: hotspotConfigured
        ? hotspotWindow !== 'all'
          ? `${filteredHotspots.length}/${hotspots.length} จุด`
          : `${filteredHotspots.length} จุดความร้อน`
        : 'ยังไม่ใส่คีย์',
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
                onClick={() => handleSelectSourceTab(tab.id)}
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

        {mapSource === 'gistda' && (
          <div className="map-time-mode-switch" role="group" aria-label="เลือกช่วงเวลาของแผนที่ GISTDA">
            <button
              type="button"
              className={`map-time-mode-btn ${!historyMode ? 'active' : ''}`}
              onClick={() => handleSwitchTimeMode('live')}
            >
              ล่าสุด (Live)
            </button>
            <button
              type="button"
              className={`map-time-mode-btn ${historyMode ? 'active' : ''}`}
              onClick={() => handleSwitchTimeMode('history')}
            >
              <Clock size={13} />
              ย้อนหลังรายชม.
            </button>
          </div>
        )}
      </div>

      <div className="map-canvas-container">
        <div ref={mapContainerRef} className="map-leaflet-mount" />

        <MapControlHud
          currentZoom={currentZoom}
          effectiveLayer={effectiveLayer}
          boundaryMode={boundaryMode}
          onChangeBoundaryMode={setBoundaryMode}
          amphoes={activeDataset.amphoes}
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
          hotspotCount={filteredHotspots.length}
          totalHotspotCount={hotspots.length}
          hotspotConfigured={hotspotConfigured}
          hotspotWindow={hotspotWindow}
          onChangeHotspotWindow={setHotspotWindow}
          mapSource={mapSource}
          historyMode={historyMode}
          densityMode={densityMode}
          onChangeDensityMode={setDensityMode}
          fillOpacity={fillOpacity}
          onChangeFillOpacity={setFillOpacity}
        />

        {historyMode ? (
          <GistdaTimeScrubberDock
            range={history.range}
            hours={history.hours}
            hoursLoading={history.hoursLoading}
            hoursError={history.hoursError}
            selectedDt={history.selectedDt}
            currentIndex={history.currentIndex}
            isPlaying={history.isPlaying}
            snapError={history.snapError}
            densityMode={densityMode}
            drawerOpen={inspectorVisible}
            onChangeRange={history.handleChangeRange}
            onSelectDt={history.handleSelectDt}
            onStepHour={history.handleStepHour}
            onTogglePlay={() => history.setIsPlaying((p) => !p)}
            onRetryHours={() => void history.reloadHours()}
          />
        ) : (
          <MapLegend
            mapSource={mapSource}
            densityMode={densityMode}
            drawerOpen={inspectorVisible}
            showSensors={showSensors}
            showHotspots={showHotspots}
            hotspotCount={filteredHotspots.length}
            totalHotspotCount={hotspots.length}
            hotspotWindow={hotspotWindow}
            air4thaiPm25={air4thaiPm25}
            dustboyLiveCount={dustboyLiveCount}
            openMeteoPm25={openMeteo?.currentPm25 ?? null}
          />
        )}

        {allowInspector &&
          (showInspector ? (
            <MapDetailDrawer
              dataset={activeDataset}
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
              historyContext={
                historyMode
                  ? {
                      recordedAt: history.selectedDt,
                      summary: history.snapshot?.summary ?? null,
                      snapLoading: history.snapLoading,
                      range: history.range,
                    }
                  : null
              }
              onOpenLineChart={onOpenLineChart}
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
          ))}
      </div>
    </div>
  )
}
