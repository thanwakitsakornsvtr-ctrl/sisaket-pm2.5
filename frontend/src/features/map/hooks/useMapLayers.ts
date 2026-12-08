import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type {
  AmphoePm25,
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
import { getAqiLevel } from '../../../utils/aqi'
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
  showSensors,
  showWind,
  showHotspots,
  selection,
  onSelectArea,
}: UseMapLayersParams) {
  const amphoeFillRef = useRef<L.GeoJSON | null>(null)
  const tambonFillRef = useRef<L.GeoJSON | null>(null)
  const amphoeOutlineRef = useRef<L.GeoJSON | null>(null)
  const sensorsRef = useRef<L.LayerGroup | null>(null)
  const windRef = useRef<L.LayerGroup | null>(null)
  const hotspotRef = useRef<L.LayerGroup | null>(null)

  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const onSelectRef = useRef(onSelectArea)
  onSelectRef.current = onSelectArea

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const clearLayer = (ref: React.MutableRefObject<L.Layer | null>) => {
      if (ref.current) {
        map.removeLayer(ref.current)
        ref.current = null
      }
    }

    clearLayer(amphoeFillRef)
    clearLayer(tambonFillRef)
    clearLayer(amphoeOutlineRef)
    clearLayer(sensorsRef)
    clearLayer(windRef)
    clearLayer(hotspotRef)

    const showChoroplethPm = mapSource === 'all' || mapSource === 'gistda'
    const renderAir4Thai = mapSource === 'all' ? showSensors : mapSource === 'air4thai'
    const renderDustBoy = mapSource === 'all' ? showSensors : mapSource === 'dustboy'
    const renderWind = mapSource === 'all' ? showWind : mapSource === 'open-meteo'
    const renderHotspots = mapSource === 'all' ? showHotspots : mapSource === 'nasa-firms'

    if (effectiveLayer === 'amphoe') {
      const layer = L.geoJSON(geoData.districts, {
        style: (feature) => {
          const code = String(feature?.properties?.code ?? '')
          const pmVal = amphoeMap.get(code)?.pm25 ?? 0
          const aqi = getAqiLevel(pmVal)
          const isSelected =
            selection.amphoeId !== null && String(selection.amphoeId) === code
          const isDimmed =
            selection.amphoeId !== null && String(selection.amphoeId) !== code

          if (!showChoroplethPm) {
            return {
              fillColor: '#94a3b8',
              fillOpacity: isSelected ? 0.2 : isDimmed ? 0.04 : 0.08,
              color: isSelected ? '#0f172a' : '#475569',
              weight: isSelected ? 2.8 : 1.3,
              opacity: isDimmed ? 0.45 : 0.85,
            }
          }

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
            buildAmphoeTooltipHtml({
              nameTh: props.name_th,
              nameEn: props.name_en,
              code,
              pmVal,
              avg24,
              aqi,
              sensorCount,
            }),
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              ;(e.target as L.Path).setStyle({
                weight: 3,
                color: '#0f172a',
                fillOpacity: showChoroplethPm ? 0.8 : 0.22,
              })
            },
            mouseout: () => layer.resetStyle(fLayer),
            click: () => {
              onSelectRef.current({
                ...selectionRef.current,
                amphoeId: Number(code),
                tambonId: null,
              })
            },
          })
        },
      }).addTo(map)
      amphoeFillRef.current = layer
    } else {
      const tambonLayer = L.geoJSON(geoData.subdistricts, {
        style: (feature) => {
          const props = feature?.properties as GeoFeatureProperties | undefined
          const code = String(props?.code ?? '')
          const distCode = String(props?.district_code ?? '')
          const pmVal = tambonMap.get(code)?.pm25 ?? 0
          const aqi = getAqiLevel(pmVal)

          const isSelectedTambon =
            selection.tambonId !== null && String(selection.tambonId) === code
          const inSelectedAmphoe =
            selection.amphoeId === null ||
            String(selection.amphoeId) === distCode

          if (!showChoroplethPm) {
            return {
              fillColor: '#94a3b8',
              fillOpacity: isSelectedTambon ? 0.24 : inSelectedAmphoe ? 0.08 : 0.03,
              color: isSelectedTambon ? '#0f172a' : '#64748b',
              weight: isSelectedTambon ? 2.6 : 0.85,
              opacity: inSelectedAmphoe ? 0.8 : 0.35,
            }
          }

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
            buildTambonTooltipHtml({
              nameTh: props.name_th,
              amphoeNameTh: rec?.ap_tn ?? '',
              code,
              pmVal,
              avg24,
              aqi,
            }),
            { sticky: true, className: 'pm-hover-tooltip' }
          )

          fLayer.on({
            mouseover: (e) => {
              ;(e.target as L.Path).setStyle({
                weight: 2.5,
                color: '#0f172a',
                fillOpacity: showChoroplethPm ? 0.85 : 0.24,
              })
            },
            mouseout: () => tambonLayer.resetStyle(fLayer),
            click: () => {
              onSelectRef.current({
                ...selectionRef.current,
                amphoeId: distCode || selectionRef.current.amphoeId,
                tambonId: Number(code),
              })
            },
          })
        },
      }).addTo(map)
      tambonFillRef.current = tambonLayer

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
      amphoeOutlineRef.current = distOutlineLayer
    }

    provinceLayerRef.current?.bringToFront()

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

        const hasLivePm = liveInfo?.pm25 !== null && liveInfo?.pm25 !== undefined
        const fillColor = isAir4Thai
          ? '#7c3aed'
          : mapSource === 'dustboy' && hasLivePm
            ? getAqiLevel(liveInfo!.pm25!).fillColor
            : site.active
              ? '#0f766e'
              : '#94a3b8'

        const marker = L.circleMarker([site.lat, site.lng], {
          pane: 'sensorsPane',
          radius: isAir4Thai ? (mapSource === 'air4thai' ? 11 : 8) : mapSource === 'dustboy' ? 7 : 5.5,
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
              ...selectionRef.current,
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
      for (const w of windVectors) {
        const flowDeg = (w.wind_direction_10m + 180) % 360
        const icon = L.divIcon({
          className: 'wind-arrow-divicon',
          html: `<div style="display:flex;flex-direction:column;align-items:center;pointer-events:auto;">
            <svg width="20" height="20" viewBox="0 0 24 24" style="transform:rotate(${flowDeg}deg);filter:drop-shadow(0 1px 2px rgba(255,255,255,0.9));">
              <path d="M12 2L17 19L12 15L7 19L12 2Z" fill="#0f172a" stroke="#ffffff" stroke-width="1.2"/>
            </svg>
            <span style="font-size:10px;font-weight:700;background:rgba(255,255,255,0.9);padding:0 3px;border-radius:4px;color:#0f172a;line-height:1.2;">${escapeHtml(w.wind_speed_10m.toFixed(0))}</span>
          </div>`,
          iconSize: [26, 30],
          iconAnchor: [13, 15],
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
        const hm = L.circleMarker([h.lat, h.lng], {
          pane: 'sensorsPane',
          radius: 7,
          color: '#fef2f2',
          weight: 2,
          fillColor: '#dc2626',
          fillOpacity: 0.9,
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
  }, [
    mapRef,
    provinceLayerRef,
    effectiveLayer,
    geoData.districts,
    geoData.subdistricts,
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
    selection.amphoeId,
    selection.tambonId,
  ])
}
