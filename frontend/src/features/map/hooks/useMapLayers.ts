import { useCallback, useEffect, useRef } from 'react'
import L from 'leaflet'
import type {
  AmphoePm25,
  DensityStyleMode,
  GeoFeatureProperties,
  GroundComparisonPayload,
  GroundSensorSite,
  HotspotEvent,
  LocationSelection,
  MapSourceMode,
  SisaketGeoData,
  TambonPm25,
  WindVector,
} from '../../../types/pm25'
import { getAqiLevel, getContinuousPm25Color } from '../../../utils/aqi'
import {
  interpretHotspotConfidence,
  interpretHotspotFrp,
} from '../../../utils/hotspot'
import {
  buildAmphoeTooltipHtml,
  buildHotspotTooltipHtml,
  buildSensorTooltipHtml,
  buildTambonTooltipHtml,
  buildWindTooltipHtml,
  escapeHtml,
} from '../utils/mapTooltips'

interface UseMapLayersParams {
  mapRef: React.RefObject<L.Map | null>
  provinceLayerRef: React.RefObject<L.GeoJSON | null>
  effectiveLayer: 'amphoe' | 'tambon'
  geoData: SisaketGeoData
  amphoeMap: Map<string, AmphoePm25>
  tambonMap: Map<string, TambonPm25>
  groundSensors: GroundSensorSite[]
  groundComparison?: GroundComparisonPayload | null
  windVectors: WindVector[]
  hotspots: HotspotEvent[]
  mapSource: MapSourceMode
  historyMode?: boolean
  densityMode?: DensityStyleMode
  fillOpacity?: number
  showSensors: boolean
  showWind: boolean
  showHotspots: boolean
  selection: LocationSelection
  onSelectArea: (next: LocationSelection) => void
}

export function useMapLayers({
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
  historyMode = false,
  densityMode = 'aqi',
  fillOpacity = 0.6,
  showSensors,
  showWind,
  showHotspots,
  selection,
  onSelectArea,
}: UseMapLayersParams) {
  const fillLayerRef = useRef<L.GeoJSON | null>(null)
  const amphoeOutlineRef = useRef<L.GeoJSON | null>(null)
  const builtForLayerRef = useRef<'amphoe' | 'tambon' | null>(null)
  const sensorsRef = useRef<L.LayerGroup | null>(null)
  const windRef = useRef<L.LayerGroup | null>(null)
  const hotspotRef = useRef<L.LayerGroup | null>(null)

  const dataRef = useRef({
    effectiveLayer,
    amphoeMap,
    tambonMap,
    groundSensors,
    mapSource,
    historyMode,
    densityMode,
    fillOpacity,
    selection,
  })
  dataRef.current = {
    effectiveLayer,
    amphoeMap,
    tambonMap,
    groundSensors,
    mapSource,
    historyMode,
    densityMode,
    fillOpacity,
    selection,
  }

  const onSelectRef = useRef(onSelectArea)
  onSelectRef.current = onSelectArea

  const computePolygonStyle = useCallback(
    (code: string, distCode = ''): L.PathOptions => {
      const {
        effectiveLayer: layerKind,
        amphoeMap: aMap,
        tambonMap: tMap,
        mapSource: src,
        historyMode: isHist,
        densityMode: dMode,
        fillOpacity: baseOpacity,
        selection: sel,
      } = dataRef.current

      const showChoroplethPm = isHist || src === 'all' || src === 'gistda'

      if (layerKind === 'amphoe') {
        const pmVal = aMap.get(code)?.pm25 ?? 0
        const isSelected = sel.amphoeId !== null && String(sel.amphoeId) === code
        const isDimmed = sel.amphoeId !== null && String(sel.amphoeId) !== code

        if (!showChoroplethPm) {
          return {
            fillColor: '#94a3b8',
            fillOpacity: isSelected ? 0.2 : isDimmed ? 0.04 : 0.08,
            color: isSelected ? '#0f172a' : '#475569',
            weight: isSelected ? 2.8 : 1.3,
            opacity: isDimmed ? 0.45 : 0.85,
          }
        }

        const fillColor =
          dMode === 'density'
            ? getContinuousPm25Color(pmVal)
            : getAqiLevel(pmVal).fillColor

        return {
          fillColor,
          fillOpacity: isSelected
            ? Math.min(0.92, baseOpacity + 0.2)
            : isDimmed
              ? Math.max(0.22, baseOpacity * 0.45)
              : baseOpacity,
          color: isSelected
            ? '#0f172a'
            : dMode === 'density'
              ? 'rgba(15, 23, 42, 0.35)'
              : '#1e293b',
          weight: isSelected ? 3.2 : 1.5,
          opacity: isDimmed ? 0.45 : dMode === 'density' ? 0.65 : 0.9,
        }
      }

      // Tambon layer
      const pmVal = tMap.get(code)?.pm25 ?? 0
      const isSelectedTambon =
        sel.tambonId !== null && String(sel.tambonId) === code
      const inSelectedAmphoe =
        sel.amphoeId === null || String(sel.amphoeId) === distCode

      if (!showChoroplethPm) {
        return {
          fillColor: '#94a3b8',
          fillOpacity: isSelectedTambon ? 0.24 : inSelectedAmphoe ? 0.08 : 0.03,
          color: isSelectedTambon ? '#0f172a' : '#64748b',
          weight: isSelectedTambon ? 2.6 : 0.85,
          opacity: inSelectedAmphoe ? 0.8 : 0.35,
        }
      }

      const fillColor =
        dMode === 'density'
          ? getContinuousPm25Color(pmVal)
          : getAqiLevel(pmVal).fillColor

      return {
        fillColor,
        fillOpacity: isSelectedTambon
          ? Math.min(0.92, baseOpacity + 0.23)
          : inSelectedAmphoe
            ? baseOpacity
            : Math.max(0.18, baseOpacity * 0.36),
        color: isSelectedTambon
          ? '#0f172a'
          : dMode === 'density'
            ? 'rgba(15, 23, 42, 0.28)'
            : '#475569',
        weight: isSelectedTambon ? 3 : 0.85,
        opacity: inSelectedAmphoe ? (dMode === 'density' ? 0.55 : 0.85) : 0.35,
      }
    },
    []
  )

  const buildTooltipHtml = useCallback((props: GeoFeatureProperties): string => {
    const {
      effectiveLayer: layerKind,
      amphoeMap: aMap,
      tambonMap: tMap,
      groundSensors: sensors,
    } = dataRef.current
    const code = String(props.code)
    if (layerKind === 'amphoe') {
      const rec = aMap.get(code)
      const pmVal = rec?.pm25 ?? 0
      const avg24 = rec?.pm25Avg24hr ?? 0
      const sensorCount = sensors.filter(
        (s) => s.amphoeCode === Number(code)
      ).length
      return buildAmphoeTooltipHtml({
        nameTh: props.name_th,
        nameEn: props.name_en,
        code,
        pmVal,
        avg24,
        aqi: getAqiLevel(pmVal),
        sensorCount,
      })
    }
    const rec = tMap.get(code)
    const pmVal = rec?.pm25 ?? 0
    const avg24 = rec?.pm25Avg24hr ?? 0
    return buildTambonTooltipHtml({
      nameTh: props.name_th,
      amphoeNameTh: rec?.ap_tn ?? '',
      code,
      pmVal,
      avg24,
      aqi: getAqiLevel(pmVal),
    })
  }, [])

  // 1. Build polygon layers only when map or effectiveLayer ('amphoe' | 'tambon') changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (fillLayerRef.current) {
      map.removeLayer(fillLayerRef.current)
      fillLayerRef.current = null
    }
    if (amphoeOutlineRef.current) {
      map.removeLayer(amphoeOutlineRef.current)
      amphoeOutlineRef.current = null
    }
    builtForLayerRef.current = effectiveLayer

    const sourceGeo =
      effectiveLayer === 'amphoe' ? geoData.districts : geoData.subdistricts

    const polygonLayer = L.geoJSON(sourceGeo, {
      style: (feature) => {
        const props = feature?.properties as GeoFeatureProperties | undefined
        return computePolygonStyle(
          String(props?.code ?? ''),
          String(props?.district_code ?? '')
        )
      },
      onEachFeature: (feature, fLayer) => {
        const props = feature.properties as GeoFeatureProperties
        const code = String(props.code)
        const distCode = String(props.district_code ?? '')
        const pathLayer = fLayer as L.Path

        fLayer.bindTooltip(buildTooltipHtml(props), {
          sticky: true,
          className: 'pm-hover-tooltip',
        })

        fLayer.on({
          mouseover: () => {
            const cur = dataRef.current
            const showChoroplethPm =
              cur.historyMode ||
              cur.mapSource === 'all' ||
              cur.mapSource === 'gistda'
            pathLayer.setStyle({
              weight: cur.effectiveLayer === 'amphoe' ? 3 : 2.5,
              color: '#0f172a',
              fillOpacity: showChoroplethPm
                ? Math.min(0.92, cur.fillOpacity + 0.2)
                : 0.22,
            })
          },
          mouseout: () => {
            pathLayer.setStyle(computePolygonStyle(code, distCode))
          },
          click: () => {
            const cur = dataRef.current
            if (cur.effectiveLayer === 'amphoe') {
              onSelectRef.current({
                ...cur.selection,
                amphoeId: Number(code),
                tambonId: null,
              })
            } else {
              const parsedDist = Number(distCode)
              onSelectRef.current({
                ...cur.selection,
                amphoeId: parsedDist || cur.selection.amphoeId,
                tambonId: Number(code),
              })
            }
          },
        })
      },
    }).addTo(map)
    fillLayerRef.current = polygonLayer

    if (effectiveLayer === 'tambon') {
      const distOutlineLayer = L.geoJSON(geoData.districts, {
        style: (feature) => {
          const code = String(feature?.properties?.code ?? '')
          const sel = dataRef.current.selection
          const isSelected =
            sel.amphoeId !== null && String(sel.amphoeId) === code
          return {
            fill: false,
            color: isSelected ? '#0f172a' : '#1e293b',
            weight: isSelected ? 3 : 1.9,
            opacity: isSelected ? 0.95 : 0.72,
          }
        },
        interactive: false,
      }).addTo(map)
      amphoeOutlineRef.current = distOutlineLayer
    }

    provinceLayerRef.current?.bringToFront()
    sensorsRef.current?.eachLayer((l) => {
      if ('bringToFront' in l && typeof l.bringToFront === 'function') {
        l.bringToFront()
      }
    })

    return () => {
      if (fillLayerRef.current) {
        map.removeLayer(fillLayerRef.current)
        fillLayerRef.current = null
      }
      if (amphoeOutlineRef.current) {
        map.removeLayer(amphoeOutlineRef.current)
        amphoeOutlineRef.current = null
      }
    }
  }, [
    mapRef,
    provinceLayerRef,
    effectiveLayer,
    geoData.districts,
    geoData.subdistricts,
    computePolygonStyle,
    buildTooltipHtml,
  ])

  // 2. Fast in-place style + tooltip updates (supports flicker-free time-lapse & instant mode/opacity toggles)
  useEffect(() => {
    const polygonLayer = fillLayerRef.current
    if (!polygonLayer || builtForLayerRef.current !== effectiveLayer) return

    polygonLayer.eachLayer((fLayer) => {
      const featureLayer = fLayer as L.Path & {
        feature?: { properties?: GeoFeatureProperties }
      }
      const props = featureLayer.feature?.properties
      if (!props) return
      const code = String(props.code)
      const distCode = String(props.district_code ?? '')
      featureLayer.setStyle(computePolygonStyle(code, distCode))
      featureLayer.setTooltipContent(buildTooltipHtml(props))
    })

    if (amphoeOutlineRef.current) {
      amphoeOutlineRef.current.eachLayer((fLayer) => {
        const featureLayer = fLayer as L.Path & {
          feature?: { properties?: GeoFeatureProperties }
        }
        const code = String(featureLayer.feature?.properties?.code ?? '')
        const isSelected =
          selection.amphoeId !== null && String(selection.amphoeId) === code
        featureLayer.setStyle({
          fill: false,
          color: isSelected ? '#0f172a' : '#1e293b',
          weight: isSelected ? 3 : 1.9,
          opacity: isSelected ? 0.95 : 0.72,
        })
      })
    }

    provinceLayerRef.current?.bringToFront()
  }, [
    provinceLayerRef,
    effectiveLayer,
    amphoeMap,
    tambonMap,
    groundSensors,
    mapSource,
    historyMode,
    densityMode,
    fillOpacity,
    selection.amphoeId,
    selection.tambonId,
    computePolygonStyle,
    buildTooltipHtml,
  ])

  // 3. Manage live overlay markers (sensors, wind, hotspots) independently
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const clearLayer = (ref: React.MutableRefObject<L.Layer | null>) => {
      if (ref.current) {
        map.removeLayer(ref.current)
        ref.current = null
      }
    }

    clearLayer(sensorsRef)
    clearLayer(windRef)
    clearLayer(hotspotRef)

    // Historical GISTDA snapshots only represent satellite spatial hours; hide live overlays to avoid temporal mismatch
    if (historyMode) return

    const renderAir4Thai =
      mapSource === 'all' ? showSensors : mapSource === 'air4thai'
    const renderDustBoy =
      mapSource === 'all' ? showSensors : mapSource === 'dustboy'
    const renderWind =
      mapSource === 'all' ? showWind : mapSource === 'open-meteo'
    const renderHotspots =
      mapSource === 'all' ? showHotspots : mapSource === 'nasa-firms'

    if ((renderAir4Thai || renderDustBoy) && groundSensors.length > 0) {
      const dustboyMap = new Map(
        (groundComparison?.dustboy?.stations ?? []).map((st) => [st.id, st])
      )
      const air4thaiLive = groundComparison?.air4thai
      const markerGroup = L.layerGroup()
      for (const site of groundSensors) {
        const isAir4Thai = site.network === 'Air4Thai'
        if (isAir4Thai && !renderAir4Thai) continue
        if (!isAir4Thai && !renderDustBoy) continue

        const tbRec = site.tambonCode
          ? tambonMap.get(String(site.tambonCode))
          : undefined
        const apRec = site.amphoeCode
          ? amphoeMap.get(String(site.amphoeCode))
          : undefined
        const modeledVal = tbRec?.pm25 ?? apRec?.pm25

        const dbReading = !isAir4Thai ? dustboyMap.get(site.id) : undefined
        const liveInfo = isAir4Thai
          ? air4thaiLive
            ? {
                pm25: air4thaiLive.pm25,
                pm10: air4thaiLive.pm10,
                aqi: air4thaiLive.aqi,
                recordedAt: air4thaiLive.recordedAt,
              }
            : undefined
          : dbReading
            ? {
                pm25: dbReading.pm25,
                pm10: dbReading.pm10,
                aqi: dbReading.aqi,
                recordedAt: dbReading.recordedAt,
                readingSource: dbReading.readingSource,
              }
            : undefined

        const hasLivePm =
          liveInfo?.pm25 !== null && liveInfo?.pm25 !== undefined
        const fillColor = isAir4Thai
          ? '#7c3aed'
          : mapSource === 'dustboy' && hasLivePm
            ? getAqiLevel(liveInfo!.pm25!).fillColor
            : site.active
              ? '#0f766e'
              : '#94a3b8'

        const marker = L.circleMarker([site.lat, site.lng], {
          pane: 'sensorsPane',
          radius: isAir4Thai
            ? mapSource === 'air4thai'
              ? 11
              : 8
            : mapSource === 'dustboy'
              ? 7
              : 5.5,
          color: '#ffffff',
          weight: 2,
          fillColor,
          fillOpacity: 0.95,
        })

        marker.bindTooltip(buildSensorTooltipHtml(site, modeledVal, liveInfo), {
          direction: 'top',
          className: 'pm-hover-tooltip',
        })

        marker.on('click', () => {
          if (site.amphoeCode) {
            onSelectRef.current({
              ...dataRef.current.selection,
              amphoeId: site.amphoeCode,
              tambonId: site.tambonCode ?? null,
            })
          }
        })

        marker.addTo(markerGroup)

        if (mapSource === 'air4thai' && isAir4Thai) {
          const valText = hasLivePm
            ? `${liveInfo!.pm25!.toFixed(1)} µg/m³`
            : 'ไม่มีค่าล่าสุด'
          const badgeIcon = L.divIcon({
            className: 'air4thai-pin-label',
            html: `<div style="background:#5b21b6;color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.28);border:1.5px solid #fff;">Air4Thai 112t: ${escapeHtml(valText)}</div>`,
            iconSize: [160, 24],
            iconAnchor: [-14, 12],
          })
          L.marker([site.lat, site.lng], {
            icon: badgeIcon,
            pane: 'sensorsPane',
            interactive: false,
          }).addTo(markerGroup)
        }
      }
      markerGroup.addTo(map)
      sensorsRef.current = markerGroup
    }

    if (renderWind && windVectors.length > 0) {
      const windGroup = L.layerGroup()
      const isWindFocused = mapSource === 'open-meteo'
      for (const w of windVectors) {
        const flowDeg = (w.wind_direction_10m + 180) % 360
        // Faster wind gently shortens flow cycle (clamped 0.95s..2.6s so motion stays calm)
        const flowDurationSec = Math.max(
          0.95,
          Math.min(2.6, 2.5 - w.wind_speed_10m * 0.09)
        ).toFixed(2)
        const strokeColor = isWindFocused ? '#0284c7' : '#0f172a'
        const svgWidth = isWindFocused ? 30 : 24
        const svgHeight = isWindFocused ? 38 : 30

        const icon = L.divIcon({
          className: 'wind-arrow-divicon',
          html: `<div class="wind-flow-marker ${isWindFocused ? 'wind-flow-focused' : ''}" style="--wind-dur:${flowDurationSec}s;">
            <svg width="${svgWidth}" height="${svgHeight}" viewBox="0 0 28 36" class="wind-flow-svg" style="transform:rotate(${flowDeg}deg);" aria-hidden="true">
              <line x1="14" y1="33" x2="14" y2="11" stroke="rgba(255,255,255,0.9)" stroke-width="4.2" stroke-linecap="round" class="wind-flow-tail-halo" />
              <line x1="14" y1="33" x2="14" y2="11" stroke="${strokeColor}" stroke-width="2.2" stroke-linecap="round" class="wind-flow-tail" />
              <g class="wind-flow-head">
                <path d="M14 3.5L20.5 14.5L14 11.4L7.5 14.5Z" fill="${strokeColor}" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round" />
              </g>
            </svg>
            <span class="wind-speed-pill">${escapeHtml(w.wind_speed_10m.toFixed(0))}</span>
          </div>`,
          iconSize: isWindFocused ? [34, 48] : [28, 40],
          iconAnchor: isWindFocused ? [17, 20] : [14, 16],
        })
        const wm = L.marker([w.lat, w.lng], { icon, pane: 'sensorsPane' })
        wm.bindTooltip(buildWindTooltipHtml(w, flowDeg), {
          direction: 'top',
          className: 'pm-hover-tooltip',
        })
        wm.addTo(windGroup)
      }
      windGroup.addTo(map)
      windRef.current = windGroup
    }

    if (renderHotspots && hotspots.length > 0) {
      const hsGroup = L.layerGroup()
      for (const h of hotspots) {
        const frpInfo = interpretHotspotFrp(h.frp)
        const confInfo = interpretHotspotConfidence(h.confidence)
        const hm = L.circleMarker([h.lat, h.lng], {
          pane: 'sensorsPane',
          radius: frpInfo.radius,
          color: confInfo.key === 'low' ? '#fef3c7' : '#fef2f2',
          weight: confInfo.key === 'high' ? 2.2 : 1.6,
          fillColor: frpInfo.color,
          fillOpacity: confInfo.key === 'low' ? 0.65 : 0.92,
          dashArray: confInfo.key === 'low' ? '2, 2' : undefined,
        })
        hm.bindTooltip(buildHotspotTooltipHtml(h), {
          direction: 'top',
          className: 'pm-hover-tooltip',
        })
        hm.addTo(hsGroup)
      }
      hsGroup.addTo(map)
      hotspotRef.current = hsGroup
    }

    return () => {
      clearLayer(sensorsRef)
      clearLayer(windRef)
      clearLayer(hotspotRef)
    }
  }, [
    mapRef,
    historyMode,
    mapSource,
    showSensors,
    showWind,
    showHotspots,
    groundSensors,
    groundComparison,
    windVectors,
    hotspots,
    amphoeMap,
    tambonMap,
  ])
}
