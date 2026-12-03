import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { ChevronRight, Layers, Maximize2, X, ZoomIn } from 'lucide-react'
import { ENV } from '../config/env'
import type {
  GeoFeatureProperties,
  LocationSelection,
  SimulationConfig,
  SisaketDataset,
  SisaketGeoData,
} from '../types/pm25'
import { AQI_LEVELS, applySimulation, getAqiLevel } from '../utils/aqi'

interface MapPageProps {
  dataset: SisaketDataset
  geoData: SisaketGeoData
  selection: LocationSelection
  simulation: SimulationConfig
  onChangeSelection: (next: LocationSelection) => void
}

type BoundaryMode = 'auto' | 'amphoe' | 'tambon'

// Zoom threshold read from .env (default 10)
const AMPHOE_TAMBON_ZOOM_THRESHOLD = ENV.map.tambonZoomThreshold

export function MapPage({
  dataset,
  geoData,
  selection,
  simulation,
  onChangeSelection,
}: MapPageProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const provinceLayerRef = useRef<L.GeoJSON | null>(null)
  const amphoeFillLayerRef = useRef<L.GeoJSON | null>(null)
  const tambonFillLayerRef = useRef<L.GeoJSON | null>(null)
  const amphoeOutlineLayerRef = useRef<L.GeoJSON | null>(null)

  const [currentZoom, setCurrentZoom] = useState<number>(ENV.map.defaultZoom)
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>('auto')
  const [showInspector, setShowInspector] = useState<boolean>(true)

  // Always keep latest callbacks/state accessible inside Leaflet listeners
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const onChangeSelectionRef = useRef(onChangeSelection)
  onChangeSelectionRef.current = onChangeSelection

  const effectiveLayer: 'amphoe' | 'tambon' =
    boundaryMode === 'auto'
      ? currentZoom >= AMPHOE_TAMBON_ZOOM_THRESHOLD
        ? 'tambon'
        : 'amphoe'
      : boundaryMode

  // Lookup maps for fast O(1) PM2.5 matching by DOPA code
  const amphoeMap = useMemo(() => {
    const m = new Map<string, (typeof dataset.amphoes)[number]>()
    for (const a of dataset.amphoes) {
      m.set(String(a.ap_idn), a)
    }
    return m
  }, [dataset.amphoes])

  const tambonMap = useMemo(() => {
    const m = new Map<string, (typeof dataset.tambons)[number]>()
    for (const t of dataset.tambons) {
      m.set(String(t.tb_idn), t)
    }
    return m
  }, [dataset.tambons])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    const map = L.map(mapContainerRef.current, {
      center: [ENV.map.centerLat, ENV.map.centerLng],
      zoom: ENV.map.defaultZoom,
      minZoom: ENV.map.minZoom,
      maxZoom: ENV.map.maxZoom,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomControl: false,
    })

    L.control.zoom({ position: 'bottomright' }).addTo(map)

    L.tileLayer(ENV.map.tileUrl, {
      attribution: ENV.map.attribution,
      maxZoom: 18,
    }).addTo(map)

    // Province boundary frame (always visible)
    const provLayer = L.geoJSON(geoData.province, {
      style: {
        color: '#0f172a',
        weight: 2.8,
        opacity: 0.85,
        fillOpacity: 0,
        dashArray: '6, 4',
      },
      interactive: false,
    }).addTo(map)
    provinceLayerRef.current = provLayer

    const provBounds = provLayer.getBounds()
    if (provBounds.isValid()) {
      map.fitBounds(provBounds, { padding: [28, 28] })
      map.setMaxBounds(provBounds.pad(0.45))
    }

    let disposed = false
    const resizeObserver = new ResizeObserver(() => {
      if (!disposed) {
        map.invalidateSize({ animate: false })
      }
    })
    resizeObserver.observe(mapContainerRef.current)

    map.on('zoomend', () => {
      if (!disposed) {
        setCurrentZoom(Number(map.getZoom().toFixed(2)))
      }
    })
    setCurrentZoom(Number(map.getZoom().toFixed(2)))

    mapRef.current = map

    return () => {
      disposed = true
      resizeObserver.disconnect()
      map.stop()
      map.remove()
      mapRef.current = null
      provinceLayerRef.current = null
      amphoeFillLayerRef.current = null
      tambonFillLayerRef.current = null
      amphoeOutlineLayerRef.current = null
    }
  }, [geoData.province])

  // Render & update GeoJSON overlay layers whenever zoom-tier, data, selection, or simulation changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    // Remove existing interactive layers
    if (amphoeFillLayerRef.current) {
      map.removeLayer(amphoeFillLayerRef.current)
      amphoeFillLayerRef.current = null
    }
    if (tambonFillLayerRef.current) {
      map.removeLayer(tambonFillLayerRef.current)
      tambonFillLayerRef.current = null
    }
    if (amphoeOutlineLayerRef.current) {
      map.removeLayer(amphoeOutlineLayerRef.current)
      amphoeOutlineLayerRef.current = null
    }

    if (effectiveLayer === 'amphoe') {
      const layer = L.geoJSON(geoData.districts, {
        style: (feature) => {
          const code = String(feature?.properties?.code ?? '')
          const rec = amphoeMap.get(code)
          const simVal = rec ? applySimulation(rec.pm25, simulation) : 0
          const aqi = getAqiLevel(simVal)
          const isSelected =
            selection.amphoeId !== null && String(selection.amphoeId) === code
          const isDimmed =
            selection.amphoeId !== null && String(selection.amphoeId) !== code

          return {
            fillColor: aqi.fillColor,
            fillOpacity: isSelected ? 0.78 : isDimmed ? 0.28 : 0.62,
            color: isSelected ? '#0f172a' : '#1e293b',
            weight: isSelected ? 3.2 : 1.5,
            opacity: isDimmed ? 0.45 : 0.9,
          }
        },
        onEachFeature: (feature, fLayer) => {
          const props = feature.properties as GeoFeatureProperties
          const code = String(props.code)
          const rec = amphoeMap.get(code)
          const simPm = rec ? applySimulation(rec.pm25, simulation) : 0
          const sim24 = rec ? applySimulation(rec.pm25Avg24hr, simulation) : 0
          const aqi = getAqiLevel(simPm)

          fLayer.bindTooltip(
            `<div style="min-width:165px">
              <div style="font-weight:700;font-size:13px;">อ.${props.name_th}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:4px;">${props.name_en} (${code})</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:16px;font-weight:800;color:${aqi.color};">${simPm.toFixed(1)} µg/m³</span>
                <span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${aqi.labelTh}</span>
              </div>
              <div style="font-size:11px;color:#475569;margin-top:2px;">เฉลี่ย 24 ชม.: ${sim24.toFixed(1)} µg/m³</div>
              <div style="font-size:10px;color:#0284c7;margin-top:3px;">คลิกเพื่อเจาะดูระดับตำบล</div>
            </div>`,
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              const target = e.target as L.Path
              target.setStyle({ weight: 3, color: '#0f172a', fillOpacity: 0.8 })
              target.bringToFront()
            },
            mouseout: () => {
              layer.resetStyle(fLayer)
            },
            click: () => {
              setShowInspector(true)
              onChangeSelectionRef.current({
                ...selectionRef.current,
                amphoeId: Number(code),
                tambonId: null,
              })
            },
          })
        },
      }).addTo(map)

      amphoeFillLayerRef.current = layer
    } else {
      // Tambon Choropleth Layer (206 subdistricts)
      const tambonLayer = L.geoJSON(geoData.subdistricts, {
        style: (feature) => {
          const props = feature?.properties as GeoFeatureProperties | undefined
          const code = String(props?.code ?? '')
          const distCode = String(props?.district_code ?? '')
          const rec = tambonMap.get(code)
          const simVal = rec ? applySimulation(rec.pm25, simulation) : 0
          const aqi = getAqiLevel(simVal)

          const isSelectedTambon =
            selection.tambonId !== null && String(selection.tambonId) === code
          const inSelectedAmphoe =
            selection.amphoeId === null ||
            String(selection.amphoeId) === distCode

          return {
            fillColor: aqi.fillColor,
            fillOpacity: isSelectedTambon
              ? 0.85
              : inSelectedAmphoe
                ? 0.65
                : 0.22,
            color: isSelectedTambon ? '#0f172a' : '#475569',
            weight: isSelectedTambon ? 3 : 0.85,
            opacity: inSelectedAmphoe ? 0.85 : 0.35,
          }
        },
        onEachFeature: (feature, fLayer) => {
          const props = feature.properties as GeoFeatureProperties
          const code = String(props.code)
          const distCode = Number(props.district_code)
          const rec = tambonMap.get(code)
          const simPm = rec ? applySimulation(rec.pm25, simulation) : 0
          const sim24 = rec ? applySimulation(rec.pm25Avg24hr, simulation) : 0
          const aqi = getAqiLevel(simPm)

          fLayer.bindTooltip(
            `<div style="min-width:175px">
              <div style="font-weight:700;font-size:13px;">ต.${props.name_th}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:4px;">อ.${rec?.ap_tn ?? ''} • รหัส ${code}</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:16px;font-weight:800;color:${aqi.color};">${simPm.toFixed(1)} µg/m³</span>
                <span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${aqi.labelTh}</span>
              </div>
              <div style="font-size:11px;color:#475569;margin-top:2px;">เฉลี่ย 24 ชม.: ${sim24.toFixed(1)} µg/m³</div>
            </div>`,
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              const target = e.target as L.Path
              target.setStyle({ weight: 2.5, color: '#0f172a', fillOpacity: 0.85 })
              target.bringToFront()
            },
            mouseout: () => {
              tambonLayer.resetStyle(fLayer)
            },
            click: () => {
              setShowInspector(true)
              onChangeSelectionRef.current({
                ...selectionRef.current,
                amphoeId: distCode || selectionRef.current.amphoeId,
                tambonId: Number(code),
              })
            },
          })
        },
      }).addTo(map)

      tambonFillLayerRef.current = tambonLayer

      // Overlay District boundaries on top of Subdistricts so Amphoe separation stays clear!
      const distOutlineLayer = L.geoJSON(geoData.districts, {
        style: (feature) => {
          const code = String(feature?.properties?.code ?? '')
          const isSelected =
            selection.amphoeId !== null && String(selection.amphoeId) === code
          return {
            fill: false,
            color: isSelected ? '#0f172a' : '#1e293b',
            weight: isSelected ? 3 : 1.9,
            opacity: isSelected ? 0.95 : 0.72,
          }
        },
        interactive: false,
      }).addTo(map)

      amphoeOutlineLayerRef.current = distOutlineLayer
    }

    // Keep outer province border on top
    provinceLayerRef.current?.bringToFront()
  }, [
    effectiveLayer,
    geoData.districts,
    geoData.subdistricts,
    amphoeMap,
    tambonMap,
    simulation,
    selection.amphoeId,
    selection.tambonId,
  ])

  // Fly/Zoom map when selection changes via dropdown or clicking a card/district
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (selection.tambonId !== null) {
      const targetFeature = geoData.subdistricts.features.find(
        (f) => String(f.properties.code) === String(selection.tambonId)
      )
      if (targetFeature) {
        const bounds = L.geoJSON(targetFeature).getBounds()
        if (bounds.isValid()) {
          map.flyToBounds(bounds, { padding: [70, 70], maxZoom: 12.5, duration: 0.6 })
        }
      }
      return
    }

    if (selection.amphoeId !== null) {
      const targetFeature = geoData.districts.features.find(
        (f) => String(f.properties.code) === String(selection.amphoeId)
      )
      if (targetFeature) {
        const bounds = L.geoJSON(targetFeature).getBounds()
        if (bounds.isValid()) {
          map.flyToBounds(bounds, { padding: [55, 55], maxZoom: 11.5, duration: 0.6 })
        }
      }
      return
    }
  }, [
    selection.amphoeId,
    selection.tambonId,
    geoData.districts.features,
    geoData.subdistricts.features,
  ])

  const handleZoomToProvince = () => {
    const map = mapRef.current
    const prov = provinceLayerRef.current
    onChangeSelection({ ...selection, amphoeId: null, tambonId: null })
    if (map && prov) {
      map.flyToBounds(prov.getBounds(), { padding: [24, 24], duration: 0.6 })
    }
  }

  const handleZoomToTambonLevel = () => {
    const map = mapRef.current
    if (!map) return
    if (map.getZoom() < AMPHOE_TAMBON_ZOOM_THRESHOLD) {
      map.setZoom(10.75)
    }
  }

  // Inspector data
  const selectedAmphoe = selection.amphoeId
    ? dataset.amphoes.find((a) => a.ap_idn === selection.amphoeId)
    : undefined
  const selectedTambon = selection.tambonId
    ? dataset.tambons.find((t) => t.tb_idn === selection.tambonId)
    : undefined

  const activeMetric = selectedTambon
    ? {
        levelLabel: 'ระดับตำบล',
        title: `ต.${selectedTambon.tb_tn}`,
        subtitle: `อ.${selectedTambon.ap_tn} • จ.ศรีสะเกษ (${selectedTambon.tb_idn})`,
        pm25: applySimulation(selectedTambon.pm25, simulation),
        avg24: applySimulation(selectedTambon.pm25Avg24hr, simulation),
      }
    : selectedAmphoe
      ? {
          levelLabel: 'ระดับอำเภอ',
          title: `อ.${selectedAmphoe.ap_tn}`,
          subtitle: `จ.ศรีสะเกษ (${selectedAmphoe.ap_idn})`,
          pm25: applySimulation(selectedAmphoe.pm25, simulation),
          avg24: applySimulation(selectedAmphoe.pm25Avg24hr, simulation),
        }
      : {
          levelLabel: 'ระดับจังหวัด',
          title: `จ.${dataset.province.pv_tn}`,
          subtitle: '22 อำเภอ • 206 ตำบล',
          pm25: applySimulation(dataset.province.pm25, simulation),
          avg24: applySimulation(dataset.province.pm25Avg24hr, simulation),
        }

  const activeAqi = getAqiLevel(activeMetric.pm25)

  const districtTambons = useMemo(() => {
    if (!selection.amphoeId) return []
    return dataset.tambons
      .filter((t) => t.ap_idn === selection.amphoeId)
      .map((t) => ({
        ...t,
        simPm25: applySimulation(t.pm25, simulation),
      }))
      .sort((a, b) => b.simPm25 - a.simPm25)
  }, [dataset.tambons, selection.amphoeId, simulation])

  return (
    <div className="map-page-wrapper">
      <div className="map-canvas-container">
        <div ref={mapContainerRef} className="map-leaflet-mount" />

        {/* Top-Left Zoom & Layer HUD */}
        <div className="map-hud-top-left">
          <div className="map-hud-card">
            <div className="zoom-indicator-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Layers size={15} color="#0284c7" />
                Zoom: {currentZoom.toFixed(1)}
              </span>
              <span className={`zoom-badge ${effectiveLayer}`}>
                {effectiveLayer === 'amphoe'
                  ? 'ขอบเขต: อำเภอ (22)'
                  : 'ขอบเขต: ตำบล (206)'}
              </span>
            </div>

            <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.3rem' }}>
              {boundaryMode === 'auto'
                ? `สลับขอบเขตอัตโนมัติ: Zoom < ${AMPHOE_TAMBON_ZOOM_THRESHOLD} แสดงอำเภอ • Zoom ≥ ${AMPHOE_TAMBON_ZOOM_THRESHOLD} แสดงตำบล`
                : `กำลังล็อกการแสดงผลระดับ${boundaryMode === 'amphoe' ? 'อำเภอ' : 'ตำบล'}`}
            </div>

            <div className="mode-pills">
              <button
                type="button"
                className={`mode-pill ${boundaryMode === 'auto' ? 'active' : ''}`}
                onClick={() => setBoundaryMode('auto')}
              >
                อัตโนมัติตาม Zoom
              </button>
              <button
                type="button"
                className={`mode-pill ${boundaryMode === 'amphoe' ? 'active' : ''}`}
                onClick={() => setBoundaryMode('amphoe')}
              >
                อำเภอ (22)
              </button>
              <button
                type="button"
                className={`mode-pill ${boundaryMode === 'tambon' ? 'active' : ''}`}
                onClick={() => setBoundaryMode('tambon')}
              >
                ตำบล (206)
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn"
                style={{ flex: 1, fontSize: '0.74rem', padding: '0.32rem 0.5rem' }}
                onClick={handleZoomToProvince}
              >
                <Maximize2 size={12} />
                ภาพรวมจังหวัด
              </button>
              <button
                type="button"
                className="btn"
                style={{ flex: 1, fontSize: '0.74rem', padding: '0.32rem 0.5rem' }}
                onClick={handleZoomToTambonLevel}
              >
                <ZoomIn size={12} />
                ซูมดูระดับตำบล
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-Center Horizontal AQI Legend */}
        <div className="map-legend">
          <strong className="legend-title">เกณฑ์ PM2.5 (µg/m³)</strong>
          <div className="legend-items">
            {AQI_LEVELS.map((lvl) => (
              <div key={lvl.key} className="legend-item">
                <span
                  className="legend-swatch"
                  style={{ background: lvl.fillColor }}
                />
                <span style={{ fontWeight: 700 }}>{lvl.rangeText}</span>
                <span style={{ color: '#475569' }}>{lvl.labelTh}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Floating Inspector Panel */}
        {showInspector ? (
          <aside className="map-inspector-panel" aria-label="รายละเอียดพื้นที่ที่เลือก">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.5rem',
              }}
            >
              <span
                className="aqi-badge"
                style={{
                  background: activeAqi.badgeBg,
                  color: activeAqi.badgeText,
                  border: `1px solid ${activeAqi.borderColor}`,
                }}
              >
                {activeMetric.levelLabel} • {activeAqi.labelTh}
              </span>
              <button
                type="button"
                className="btn"
                style={{ padding: '0.25rem 0.4rem' }}
                onClick={() => setShowInspector(false)}
                title="ซ่อนแผงข้อมูล"
              >
                <X size={14} />
              </button>
            </div>

            {/* Hierarchy Breadcrumb */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
                flexWrap: 'wrap',
                fontSize: '0.75rem',
                color: '#64748b',
                marginBottom: '0.4rem',
              }}
            >
              <button
                type="button"
                onClick={handleZoomToProvince}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#0284c7',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                  fontFamily: 'inherit',
                }}
              >
                จ.ศรีสะเกษ
              </button>
              {selectedAmphoe && (
                <>
                  <ChevronRight size={12} />
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSelection({
                        ...selection,
                        amphoeId: selectedAmphoe.ap_idn,
                        tambonId: null,
                      })
                    }
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: selectedTambon ? '#0284c7' : '#0f172a',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                      fontFamily: 'inherit',
                    }}
                  >
                    อ.{selectedAmphoe.ap_tn}
                  </button>
                </>
              )}
              {selectedTambon && (
                <>
                  <ChevronRight size={12} />
                  <span style={{ color: '#0f172a', fontWeight: 600 }}>
                    ต.{selectedTambon.tb_tn}
                  </span>
                </>
              )}
            </div>

            <h3 style={{ margin: '0 0 0.15rem', fontSize: '1.2rem' }}>
              {activeMetric.title}
            </h3>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: '0.75rem' }}>
              {activeMetric.subtitle}
            </div>

            <div
              style={{
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px',
                padding: '0.75rem 0.9rem',
                marginBottom: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <div>
                  <span
                    style={{
                      fontSize: '2.1rem',
                      fontWeight: 800,
                      color: activeAqi.color,
                      lineHeight: 1,
                    }}
                  >
                    {activeMetric.pm25.toFixed(1)}
                  </span>
                  <span className="pm-unit">µg/m³</span>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.76rem', color: '#64748b' }}>
                  เฉลี่ย 24 ชม.
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem' }}>
                    {activeMetric.avg24.toFixed(1)} µg/m³
                  </div>
                </div>
              </div>
              <p style={{ margin: '0.5rem 0 0', fontSize: '0.77rem', color: '#475569' }}>
                {activeAqi.adviceTh}
              </p>
            </div>

            {/* Drilldown list of Tambons inside selected Amphoe */}
            {selectedAmphoe ? (
              <div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#0f172a',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>ตำบลใน อ.{selectedAmphoe.ap_tn} ({districtTambons.length})</span>
                  <span style={{ color: '#64748b', fontWeight: 500 }}>PM2.5</span>
                </div>
                <div className="inspector-tambon-list">
                  {districtTambons.map((tb) => {
                    const tbAqi = getAqiLevel(tb.simPm25)
                    const isActive = selection.tambonId === tb.tb_idn
                    return (
                      <button
                        key={tb.tb_idn}
                        type="button"
                        className="inspector-tambon-item"
                        style={
                          isActive
                            ? { background: '#e0f2fe', borderColor: '#0284c7', fontWeight: 700 }
                            : undefined
                        }
                        onClick={() =>
                          onChangeSelection({
                            ...selection,
                            amphoeId: tb.ap_idn,
                            tambonId: tb.tb_idn,
                          })
                        }
                      >
                        <span>ต.{tb.tb_tn}</span>
                        <span style={{ fontWeight: 700, color: tbAqi.color }}>
                          {tb.simPm25.toFixed(1)} µg/m³
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  5 อำเภอค่าฝุ่นสูงสุดขณะนี้
                </div>
                <div className="inspector-tambon-list">
                  {[...dataset.amphoes]
                    .map((a) => ({
                      ...a,
                      simPm25: applySimulation(a.pm25, simulation),
                    }))
                    .sort((a, b) => b.simPm25 - a.simPm25)
                    .slice(0, 5)
                    .map((a) => {
                      const aAqi = getAqiLevel(a.simPm25)
                      return (
                        <button
                          key={a.ap_idn}
                          type="button"
                          className="inspector-tambon-item"
                          onClick={() =>
                            onChangeSelection({
                              ...selection,
                              amphoeId: a.ap_idn,
                              tambonId: null,
                            })
                          }
                        >
                          <span>อ.{a.ap_tn}</span>
                          <span style={{ fontWeight: 700, color: aAqi.color }}>
                            {a.simPm25.toFixed(1)} µg/m³
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>
            )}
          </aside>
        ) : (
          <button
            type="button"
            className="btn"
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              zIndex: 800,
              boxShadow: 'var(--shadow-md)',
            }}
            onClick={() => setShowInspector(true)}
          >
            แสดงข้อมูลพื้นที่
          </button>
        )}
      </div>
    </div>
  )
}
