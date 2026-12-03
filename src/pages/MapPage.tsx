import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import {
  ChevronRight,
  Layers,
  Maximize2,
  Radio,
  Satellite,
  X,
  ZoomIn,
} from 'lucide-react'
import { TrendSparkline } from '../components/TrendSparkline'
import { ENV } from '../config/env'
import type {
  GeoFeatureProperties,
  GroundSensorSite,
  HotspotEvent,
  LocationSelection,
  OpenMeteoComparison,
  SisaketDataset,
  SisaketGeoData,
  WindVector,
} from '../types/pm25'
import { AQI_LEVELS, getAqiLevel } from '../utils/aqi'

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

type BoundaryMode = 'auto' | 'amphoe' | 'tambon'

// Zoom threshold read from .env (default 10)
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
  const mapRef = useRef<L.Map | null>(null)
  const provinceLayerRef = useRef<L.GeoJSON | null>(null)
  const amphoeFillLayerRef = useRef<L.GeoJSON | null>(null)
  const tambonFillLayerRef = useRef<L.GeoJSON | null>(null)
  const amphoeOutlineLayerRef = useRef<L.GeoJSON | null>(null)
  const sensorMarkersLayerRef = useRef<L.LayerGroup | null>(null)
  const windLayerRef = useRef<L.LayerGroup | null>(null)
  const hotspotLayerRef = useRef<L.LayerGroup | null>(null)

  const [currentZoom, setCurrentZoom] = useState<number>(ENV.map.defaultZoom)
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>('auto')
  const [showSensors, setShowSensors] = useState<boolean>(true)
  const [showWind, setShowWind] = useState<boolean>(true)
  const [showHotspots, setShowHotspots] = useState<boolean>(true)
  const [showInspector, setShowInspector] = useState<boolean>(
    () => selection.amphoeId !== null || selection.tambonId !== null
  )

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

    const sensorsPane = map.createPane('sensorsPane')
    sensorsPane.style.zIndex = '450'

    L.tileLayer(ENV.map.tileUrl, {
      attribution: ENV.map.attribution,
      maxZoom: 18,
    }).addTo(map)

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
      map.fitBounds(provBounds, { padding: [28, 28], animate: false })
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
      map.remove()
      mapRef.current = null
      provinceLayerRef.current = null
      amphoeFillLayerRef.current = null
      tambonFillLayerRef.current = null
      amphoeOutlineLayerRef.current = null
      sensorMarkersLayerRef.current = null
      windLayerRef.current = null
      hotspotLayerRef.current = null
    }
  }, [geoData.province])

  // Render & update GeoJSON overlay layers + Ground Sensor pins
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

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
    if (sensorMarkersLayerRef.current) {
      map.removeLayer(sensorMarkersLayerRef.current)
      sensorMarkersLayerRef.current = null
    }
    if (windLayerRef.current) {
      map.removeLayer(windLayerRef.current)
      windLayerRef.current = null
    }
    if (hotspotLayerRef.current) {
      map.removeLayer(hotspotLayerRef.current)
      hotspotLayerRef.current = null
    }

    if (effectiveLayer === 'amphoe') {
      const layer = L.geoJSON(geoData.districts, {
        style: (feature) => {
          const code = String(feature?.properties?.code ?? '')
          const rec = amphoeMap.get(code)
          const pmVal = rec?.pm25 ?? 0
          const aqi = getAqiLevel(pmVal)
          const isSelected =
            selection.amphoeId !== null && String(selection.amphoeId) === code
          const isDimmed =
            selection.amphoeId !== null && String(selection.amphoeId) !== code

          return {
            fillColor: aqi.fillColor,
            fillOpacity: isSelected ? 0.78 : isDimmed ? 0.28 : 0.6,
            color: isSelected ? '#0f172a' : '#1e293b',
            weight: isSelected ? 3.2 : 1.5,
            opacity: isDimmed ? 0.45 : 0.9,
          }
        },
        onEachFeature: (feature, fLayer) => {
          const props = feature.properties as GeoFeatureProperties
          const code = String(props.code)
          const rec = amphoeMap.get(code)
          const pmVal = rec?.pm25 ?? 0
          const avg24 = rec?.pm25Avg24hr ?? 0
          const aqi = getAqiLevel(pmVal)
          const sensorCount = groundSensors.filter(
            (s) => s.amphoeCode === Number(code)
          ).length

          fLayer.bindTooltip(
            `<div style="min-width:180px">
              <div style="font-weight:700;font-size:13px;">อ.${props.name_th}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:4px;">${props.name_en} (${code})</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:16px;font-weight:800;color:${aqi.color};">${pmVal.toFixed(1)} µg/m³</span>
                <span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${aqi.labelTh}</span>
              </div>
              <div style="font-size:11px;color:#475569;margin-top:2px;">เฉลี่ย 24 ชม. (GISTDA): ${avg24.toFixed(1)} µg/m³</div>
              <div style="font-size:11px;color:${sensorCount > 0 ? '#0f766e' : '#b45309'};margin-top:3px;font-weight:600;">
                ${sensorCount > 0 ? `จุดวัดภาคพื้นดิน: ${sensorCount} จุด` : 'ไม่มีจุดวัดภาคพื้นดิน (ดาวเทียม 100%)'}
              </div>
            </div>`,
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              const target = e.target as L.Path
              target.setStyle({ weight: 3, color: '#0f172a', fillOpacity: 0.8 })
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
      const tambonLayer = L.geoJSON(geoData.subdistricts, {
        style: (feature) => {
          const props = feature?.properties as GeoFeatureProperties | undefined
          const code = String(props?.code ?? '')
          const distCode = String(props?.district_code ?? '')
          const rec = tambonMap.get(code)
          const pmVal = rec?.pm25 ?? 0
          const aqi = getAqiLevel(pmVal)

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
                ? 0.62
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
          const pmVal = rec?.pm25 ?? 0
          const avg24 = rec?.pm25Avg24hr ?? 0
          const aqi = getAqiLevel(pmVal)

          fLayer.bindTooltip(
            `<div style="min-width:180px">
              <div style="font-weight:700;font-size:13px;">ต.${props.name_th}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:4px;">อ.${rec?.ap_tn ?? ''} • รหัส ${code}</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-size:16px;font-weight:800;color:${aqi.color};">${pmVal.toFixed(1)} µg/m³</span>
                <span style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${aqi.labelTh}</span>
              </div>
              <div style="font-size:11px;color:#475569;margin-top:2px;">เฉลี่ย 24 ชม. (GISTDA): ${avg24.toFixed(1)} µg/m³</div>
              <div style="font-size:10px;color:#64748b;margin-top:2px;">ที่มา: โมเดลดาวเทียม GISTDA</div>
            </div>`,
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              const target = e.target as L.Path
              target.setStyle({ weight: 2.5, color: '#0f172a', fillOpacity: 0.85 })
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

    provinceLayerRef.current?.bringToFront()

    // Physical Ground Sensor Pins Layer (Air4Thai + CMUCCDC DustBoy)
    if (showSensors && groundSensors.length > 0) {
      const markerGroup = L.layerGroup()
      for (const site of groundSensors) {
        const isAir4Thai = site.network === 'Air4Thai'
        const tbRec = site.tambonCode
          ? tambonMap.get(String(site.tambonCode))
          : undefined
        const apRec = site.amphoeCode
          ? amphoeMap.get(String(site.amphoeCode))
          : undefined
        const modeledVal = tbRec?.pm25 ?? apRec?.pm25

        const marker = L.circleMarker([site.lat, site.lng], {
          pane: 'sensorsPane',
          radius: isAir4Thai ? 8 : 5.5,
          color: '#ffffff',
          weight: 2,
          fillColor: isAir4Thai ? '#7c3aed' : site.active ? '#0f766e' : '#94a3b8',
          fillOpacity: 0.95,
        })

        marker.bindTooltip(
          `<div style="min-width:205px">
            <div style="font-size:11px;font-weight:800;color:${isAir4Thai ? '#6d28d9' : '#0f766e'};margin-bottom:2px;">
              ${isAir4Thai ? 'สถานีมาตรฐาน Air4Thai (คพ.)' : `จุดติดตั้ง DustBoy (${site.id.replace('dustboy-', '#')})`}
            </div>
            <div style="font-weight:700;font-size:12.5px;">${site.nameTh}</div>
            <div style="font-size:11px;color:#64748b;margin-top:2px;">
              ${site.tambonNameTh ? `ต.${site.tambonNameTh} ` : ''}${site.amphoeNameTh ? `อ.${site.amphoeNameTh}` : ''}
            </div>
            <div style="font-size:11px;color:#475569;margin-top:3px;">
              พิกัด: ${site.lat.toFixed(4)}, ${site.lng.toFixed(4)}
            </div>
            ${
              modeledVal !== undefined
                ? `<div style="font-size:11px;color:#0284c7;font-weight:600;margin-top:3px;">
                     ค่าโมเดล GISTDA ในพื้นที่: ${modeledVal.toFixed(1)} µg/m³
                   </div>`
                : ''
            }
          </div>`,
          { direction: 'top', className: 'pm-hover-tooltip' }
        )

        marker.on('click', () => {
          setShowInspector(true)
          if (site.amphoeCode) {
            onChangeSelectionRef.current({
              ...selectionRef.current,
              amphoeId: site.amphoeCode,
              tambonId: site.tambonCode ?? null,
            })
          }
        })

        marker.addTo(markerGroup)
      }
      markerGroup.addTo(map)
      sensorMarkersLayerRef.current = markerGroup
    }

    // Wind Direction & Speed Overlay Layer (22 districts)
    if (showWind && windVectors.length > 0) {
      const windGroup = L.layerGroup()
      for (const w of windVectors) {
        // Meteorological wind_direction is origin bearing; +180 shows travel direction
        const flowDeg = (w.wind_direction_10m + 180) % 360
        const icon = L.divIcon({
          className: 'wind-arrow-divicon',
          html: `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
            <svg width="20" height="20" viewBox="0 0 24 24" style="transform:rotate(${flowDeg}deg);filter:drop-shadow(0 1px 2px rgba(255,255,255,0.9));">
              <path d="M12 2L17 19L12 15L7 19L12 2Z" fill="#0f172a" stroke="#ffffff" stroke-width="1.2"/>
            </svg>
            <span style="font-size:9px;font-weight:700;background:rgba(255,255,255,0.85);padding:0 3px;border-radius:4px;color:#0f172a;line-height:1.2;">${w.wind_speed_10m.toFixed(0)}</span>
          </div>`,
          iconSize: [26, 30],
          iconAnchor: [13, 15],
        })
        const wm = L.marker([w.lat, w.lng], { icon, pane: 'sensorsPane' })
        wm.bindTooltip(
          `<div style="min-width:165px">
            <div style="font-weight:700;font-size:12.5px;">ลม อ.${w.amphoe_name_th}</div>
            <div style="font-size:11px;color:#334155;">ความเร็ว: <strong>${w.wind_speed_10m.toFixed(1)} km/h</strong></div>
            <div style="font-size:11px;color:#334155;">พัดมาจากทิศ ${w.wind_direction_10m}° → เคลื่อนไป ${flowDeg}°</div>
            ${w.temperature_2m !== null ? `<div style="font-size:11px;color:#64748b;">อุณหภูมิ: ${w.temperature_2m}°C</div>` : ''}
          </div>`,
          { direction: 'top', className: 'pm-hover-tooltip' }
        )
        wm.addTo(windGroup)
      }
      windGroup.addTo(map)
      windLayerRef.current = windGroup
    }

    // NASA FIRMS Hotspots Layer
    if (showHotspots && hotspots.length > 0) {
      const hsGroup = L.layerGroup()
      for (const h of hotspots) {
        const hm = L.circleMarker([h.lat, h.lng], {
          pane: 'sensorsPane',
          radius: 7,
          color: '#fef2f2',
          weight: 2,
          fillColor: '#dc2626',
          fillOpacity: 0.9,
        })
        hm.bindTooltip(
          `<div style="min-width:185px">
            <div style="font-weight:800;font-size:11px;color:#dc2626;">จุดความร้อน (Hotspot)</div>
            <div style="font-weight:700;font-size:12.5px;">${h.tambon_name_th ? `ต.${h.tambon_name_th} ` : ''}${h.amphoe_name_th}</div>
            <div style="font-size:11px;color:#475569;">วันที่: ${h.acq_date} ${h.acq_time} UTC</div>
            <div style="font-size:11px;color:#475569;">FRP: ${h.frp ?? '-'} MW • ความเชื่อมั่น: ${h.confidence || '-'}</div>
          </div>`,
          { direction: 'top', className: 'pm-hover-tooltip' }
        )
        hm.addTo(hsGroup)
      }
      hsGroup.addTo(map)
      hotspotLayerRef.current = hsGroup
    }
  }, [
    effectiveLayer,
    geoData.districts,
    geoData.subdistricts,
    amphoeMap,
    tambonMap,
    groundSensors,
    windVectors,
    hotspots,
    showSensors,
    showWind,
    showHotspots,
    selection.amphoeId,
    selection.tambonId,
  ])

  // Fly/Zoom map when selection changes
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
          map.flyToBounds(bounds, {
            padding: [70, 70],
            maxZoom: 12.5,
            duration: 0.6,
          })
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
          map.flyToBounds(bounds, {
            padding: [55, 55],
            maxZoom: 11.5,
            duration: 0.6,
          })
        }
      }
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
      map.flyToBounds(prov.getBounds(), { padding: [28, 28], duration: 0.6 })
    }
  }

  const handleZoomToTambonLevel = () => {
    const map = mapRef.current
    if (!map) return
    if (map.getZoom() < AMPHOE_TAMBON_ZOOM_THRESHOLD) {
      map.setZoom(10.75)
    }
  }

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
        pm25: selectedTambon.pm25,
        avg24: selectedTambon.pm25Avg24hr,
      }
    : selectedAmphoe
      ? {
          levelLabel: 'ระดับอำเภอ',
          title: `อ.${selectedAmphoe.ap_tn}`,
          subtitle: `จ.ศรีสะเกษ (${selectedAmphoe.ap_idn})`,
          pm25: selectedAmphoe.pm25,
          avg24: selectedAmphoe.pm25Avg24hr,
        }
      : {
          levelLabel: 'ระดับจังหวัด',
          title: `จ.${dataset.province.pv_tn}`,
          subtitle: '22 อำเภอ • 206 ตำบล',
          pm25: dataset.province.pm25,
          avg24: dataset.province.pm25Avg24hr,
        }

  const activeAqi = getAqiLevel(activeMetric.pm25)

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

  const camsCurrent = openMeteo?.currentPm25 ?? null

  return (
    <div className="map-page-wrapper">
      <div className="map-canvas-container">
        <div ref={mapContainerRef} className="map-leaflet-mount" />

        {/* Top-Left Zoom, Layer & Sensor Toggle HUD */}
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
                : `ล็อกการแสดงผลระดับ${boundaryMode === 'amphoe' ? 'อำเภอ' : 'ตำบล'}`}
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

            <div style={{ marginTop: '0.5rem' }}>
              <select
                className="filter-select"
                style={{ height: '32px', fontSize: '0.78rem' }}
                value={selection.amphoeId ?? ''}
                aria-label="เลือกอำเภอบนแผนที่"
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null
                  if (val === null) {
                    handleZoomToProvince()
                  } else {
                    setShowInspector(true)
                    onChangeSelection({
                      ...selection,
                      amphoeId: val,
                      tambonId: null,
                    })
                  }
                }}
              >
                <option value="">เลือกดูรายอำเภอ (ทั้งจังหวัด 22 อำเภอ)</option>
                {[...dataset.amphoes]
                  .sort((a, b) => a.ap_tn.localeCompare(b.ap_tn, 'th'))
                  .map((a) => (
                    <option key={a.ap_idn} value={a.ap_idn}>
                      อ.{a.ap_tn} ({a.pm25.toFixed(1)} µg/m³)
                    </option>
                  ))}
              </select>
            </div>

            <div
              style={{
                marginTop: '0.5rem',
                paddingTop: '0.45rem',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.32rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showSensors}
                    onChange={(e) => setShowSensors(e.target.checked)}
                  />
                  จุดวัดจริง ({groundSensors.length})
                </label>
                <span style={{ fontSize: '0.68rem', color: '#64748b' }}>
                  Air4Thai 1 • DustBoy {groundSensors.length - 1}
                </span>
              </div>

              {windVectors.length > 0 && (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showWind}
                    onChange={(e) => setShowWind(e.target.checked)}
                  />
                  ทิศทางและความเร็วลม ({windVectors.length} อำเภอ)
                </label>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={showHotspots}
                    onChange={(e) => setShowHotspots(e.target.checked)}
                  />
                  จุดความร้อน ({hotspots.length})
                </label>
                {!hotspotConfigured && (
                  <span style={{ fontSize: '0.66rem', color: '#b45309', fontWeight: 600 }}>
                    รอ NASA_FIRMS_MAP_KEY
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Center Horizontal AQI & Sensor Legend */}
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
            {showSensors && (
              <>
                <div className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: '#7c3aed' }}
                  />
                  <span style={{ fontWeight: 600 }}>Air4Thai</span>
                </div>
                <div className="legend-item">
                  <span
                    className="legend-dot"
                    style={{ background: '#0f766e' }}
                  />
                  <span style={{ fontWeight: 600 }}>DustBoy</span>
                </div>
              </>
            )}
            {showHotspots && hotspots.length > 0 && (
              <div className="legend-item">
                <span
                  className="legend-dot"
                  style={{ background: '#dc2626' }}
                />
                <span style={{ fontWeight: 600 }}>Hotspot</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Floating Inspector Panel */}
        {showInspector ? (
          <aside className="map-inspector-panel" aria-label="รายละเอียดพื้นที่และจุดวัดจริง">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.45rem',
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
                marginBottom: '0.35rem',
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

            <h3 style={{ margin: '0 0 0.1rem', fontSize: '1.18rem' }}>
              {activeMetric.title}
            </h3>
            <div style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '0.6rem' }}>
              {activeMetric.subtitle}
            </div>

            {/* GISTDA + CAMS Comparison Box */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px',
                padding: '0.7rem 0.85rem',
                marginBottom: '0.7rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', color: '#0369a1', fontWeight: 700, marginBottom: '0.3rem' }}>
                <Satellite size={12} />
                ค่าประมาณการจากโมเดลดาวเทียม GISTDA
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <div>
                  <span
                    style={{
                      fontSize: '2rem',
                      fontWeight: 800,
                      color: activeAqi.color,
                      lineHeight: 1,
                    }}
                  >
                    {activeMetric.pm25.toFixed(1)}
                  </span>
                  <span className="pm-unit">µg/m³</span>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.75rem', color: '#64748b' }}>
                  เฉลี่ย 24 ชม.
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.86rem' }}>
                    {activeMetric.avg24.toFixed(1)} µg/m³
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: '0.5rem',
                  paddingTop: '0.45rem',
                  borderTop: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.76rem',
                }}
              >
                <span style={{ color: '#475569' }}>โมเดล Open-Meteo CAMS:</span>
                <strong style={{ color: '#0f766e' }}>
                  {openMeteoLoading
                    ? '...'
                    : camsCurrent !== null
                      ? `${camsCurrent.toFixed(1)} µg/m³`
                      : 'N/A'}
                </strong>
              </div>

              {openMeteo && (
                <div style={{ marginTop: '0.45rem' }}>
                  <TrendSparkline
                    hourly={openMeteo.hourly}
                    gistdaValue={activeMetric.pm25}
                    height={72}
                  />
                </div>
              )}
            </div>

            {/* Ground Sensor Presence in Selected Area */}
            <div style={{ marginBottom: '0.7rem' }}>
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  marginBottom: '0.35rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Radio size={13} color="#0f766e" />
                จุดติดตั้งเซนเซอร์จริงในพื้นที่ ({sensorsInSelection.length})
              </div>
              {sensorsInSelection.length === 0 ? (
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: '#92400e',
                    background: '#fef3c7',
                    border: '1px solid #fde68a',
                    borderRadius: '8px',
                    padding: '0.45rem 0.6rem',
                  }}
                >
                  พื้นที่นี้ยังไม่มีจุดติดตั้งเซนเซอร์ภาคพื้นดิน ค่าที่แสดงจึงมาจากโมเดลดาวเทียม GISTDA 100%
                </div>
              ) : (
                <div className="inspector-tambon-list" style={{ maxHeight: '130px' }}>
                  {sensorsInSelection.map((site) => (
                    <div
                      key={site.id}
                      style={{
                        fontSize: '0.74rem',
                        background: '#f0fdfa',
                        border: '1px solid #99f6e4',
                        borderRadius: '8px',
                        padding: '0.38rem 0.55rem',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>
                        [{site.network}] {site.nameTh}
                      </div>
                      <div style={{ color: '#475569', fontSize: '0.7rem' }}>
                        {site.tambonNameTh ? `ต.${site.tambonNameTh} ` : ''}
                        {site.amphoeNameTh ? `อ.${site.amphoeNameTh}` : ''} • ({site.lat.toFixed(3)}, {site.lng.toFixed(3)})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Drilldown list of Tambons or top Amphoes */}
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
                  <span style={{ color: '#64748b', fontWeight: 500 }}>GISTDA</span>
                </div>
                <div className="inspector-tambon-list">
                  {districtTambons.map((tb) => {
                    const tbAqi = getAqiLevel(tb.pm25)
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
                          {tb.pm25.toFixed(1)} µg/m³
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                  5 อำเภอค่าฝุ่นสูงสุด (GISTDA)
                </div>
                <div className="inspector-tambon-list">
                  {[...dataset.amphoes]
                    .sort((a, b) => b.pm25 - a.pm25)
                    .slice(0, 5)
                    .map((a) => {
                      const aAqi = getAqiLevel(a.pm25)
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
                            {a.pm25.toFixed(1)} µg/m³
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
