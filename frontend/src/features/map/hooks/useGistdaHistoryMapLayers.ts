import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type {
  AmphoePm25,
  GeoFeatureProperties,
  SisaketGeoData,
  TambonPm25,
} from '../../../types/pm25'
import { getAqiLevel, getContinuousPm25Color } from '../../../utils/aqi'
import {
  buildAmphoeTooltipHtml,
  buildTambonTooltipHtml,
} from '../utils/mapTooltips'

export type DensityStyleMode = 'density' | 'aqi'

export interface HistoryMapSelectedArea {
  level: 'amphoe' | 'tambon'
  code: string
  nameTh: string
  parentNameTh?: string
  pm25: number
  pm25Avg24h: number
}

interface UseGistdaHistoryMapLayersParams {
  mapRef: React.RefObject<L.Map | null>
  effectiveLayer: 'amphoe' | 'tambon'
  geoData: SisaketGeoData
  amphoeMap: Map<string, AmphoePm25>
  tambonMap: Map<string, TambonPm25>
  densityMode: DensityStyleMode
  fillOpacity: number
  selectedCode: string | null
  onSelectArea: (area: HistoryMapSelectedArea) => void
}

export function useGistdaHistoryMapLayers({
  mapRef,
  effectiveLayer,
  geoData,
  amphoeMap,
  tambonMap,
  densityMode,
  fillOpacity,
  selectedCode,
  onSelectArea,
}: UseGistdaHistoryMapLayersParams) {
  const layerRef = useRef<L.GeoJSON | null>(null)
  const builtForModeRef = useRef<'amphoe' | 'tambon' | null>(null)
  const featureLayersRef = useRef<Map<string, L.Path>>(new Map())

  const dataRef = useRef({
    effectiveLayer,
    amphoeMap,
    tambonMap,
    densityMode,
    fillOpacity,
    selectedCode,
  })
  dataRef.current = {
    effectiveLayer,
    amphoeMap,
    tambonMap,
    densityMode,
    fillOpacity,
    selectedCode,
  }

  const onSelectRef = useRef(onSelectArea)
  onSelectRef.current = onSelectArea

  const computeStyle = (code: string): L.PathOptions => {
    const {
      effectiveLayer: layerKind,
      amphoeMap: aMap,
      tambonMap: tMap,
      densityMode: mode,
      fillOpacity: opacity,
      selectedCode: sel,
    } = dataRef.current

    const pmVal =
      layerKind === 'amphoe'
        ? aMap.get(code)?.pm25 ?? 0
        : tMap.get(code)?.pm25 ?? 0

    const fillColor =
      mode === 'density'
        ? getContinuousPm25Color(pmVal)
        : getAqiLevel(pmVal).fillColor

    const isSelected = sel !== null && sel === code
    const hasSelection = sel !== null

    return {
      fillColor,
      fillOpacity: isSelected
        ? Math.min(0.92, opacity + 0.2)
        : hasSelection
          ? Math.max(0.22, opacity * 0.65)
          : opacity,
      color: isSelected
        ? '#0f172a'
        : mode === 'density'
          ? 'rgba(15, 23, 42, 0.28)'
          : '#334155',
      weight: isSelected ? 2.6 : layerKind === 'amphoe' ? 1.1 : 0.6,
      opacity: isSelected ? 0.95 : mode === 'density' ? 0.5 : 0.75,
    }
  }

  const buildTooltipForCode = (props: GeoFeatureProperties): string => {
    const { effectiveLayer: layerKind, amphoeMap: aMap, tambonMap: tMap } =
      dataRef.current
    const code = String(props.code)
    if (layerKind === 'amphoe') {
      const rec = aMap.get(code)
      const pmVal = rec?.pm25 ?? 0
      const avg24 = rec?.pm25Avg24hr ?? 0
      return buildAmphoeTooltipHtml({
        nameTh: props.name_th,
        nameEn: props.name_en,
        code,
        pmVal,
        avg24,
        aqi: getAqiLevel(pmVal),
        sensorCount: 0,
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
  }

  // Build GeoJSON polygons only when map or effectiveLayer ('amphoe' | 'tambon') changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (layerRef.current) {
      map.removeLayer(layerRef.current)
      layerRef.current = null
    }
    featureLayersRef.current.clear()
    builtForModeRef.current = effectiveLayer

    const sourceGeo =
      effectiveLayer === 'amphoe' ? geoData.districts : geoData.subdistricts

    const layer = L.geoJSON(sourceGeo, {
      style: (feature) => computeStyle(String(feature?.properties?.code ?? '')),
      onEachFeature: (feature, fLayer) => {
        const props = feature.properties as GeoFeatureProperties
        const code = String(props.code)
        const pathLayer = fLayer as L.Path
        featureLayersRef.current.set(code, pathLayer)

        fLayer.bindTooltip(buildTooltipForCode(props), {
          sticky: true,
          className: 'pm-hover-tooltip',
        })

        fLayer.on({
          mouseover: () => {
            pathLayer.setStyle({
              weight: 2.4,
              color: '#0f172a',
              fillOpacity: Math.min(0.92, dataRef.current.fillOpacity + 0.18),
            })
          },
          mouseout: () => {
            pathLayer.setStyle(computeStyle(code))
          },
          click: () => {
            const cur = dataRef.current
            if (cur.effectiveLayer === 'amphoe') {
              const rec = cur.amphoeMap.get(code)
              onSelectRef.current({
                level: 'amphoe',
                code,
                nameTh: props.name_th,
                pm25: rec?.pm25 ?? 0,
                pm25Avg24h: rec?.pm25Avg24hr ?? 0,
              })
            } else {
              const rec = cur.tambonMap.get(code)
              onSelectRef.current({
                level: 'tambon',
                code,
                nameTh: props.name_th,
                parentNameTh: rec?.ap_tn,
                pm25: rec?.pm25 ?? 0,
                pm25Avg24h: rec?.pm25Avg24hr ?? 0,
              })
            }
          },
        })
      },
    }).addTo(map)

    layerRef.current = layer

    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current)
        layerRef.current = null
      }
      featureLayersRef.current.clear()
    }
  }, [mapRef, effectiveLayer, geoData.districts, geoData.subdistricts])

  // Fast in-place style + tooltip update on hourly change / opacity / mode change
  useEffect(() => {
    const layer = layerRef.current
    if (!layer || builtForModeRef.current !== effectiveLayer) return

    layer.eachLayer((fLayer) => {
      const featureLayer = fLayer as L.Path & {
        feature?: { properties?: GeoFeatureProperties }
      }
      const props = featureLayer.feature?.properties
      if (!props) return
      const code = String(props.code)
      featureLayer.setStyle(computeStyle(code))
      featureLayer.setTooltipContent(buildTooltipForCode(props))
    })
  }, [
    effectiveLayer,
    amphoeMap,
    tambonMap,
    densityMode,
    fillOpacity,
    selectedCode,
  ])
}
