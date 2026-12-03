import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { ENV } from '../../../config/env'
import type { LocationSelection, SisaketGeoData } from '../../../types/pm25'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

export function useLeafletMap(
  containerRef: React.RefObject<HTMLDivElement | null>,
  geoData: SisaketGeoData,
  selection: LocationSelection
) {
  const mapRef = useRef<L.Map | null>(null)
  const provinceLayerRef = useRef<L.GeoJSON | null>(null)
  const [currentZoom, setCurrentZoom] = useState<number>(ENV.map.defaultZoom)

  useEffect(() => {
    const el = containerRef.current
    if (!el || mapRef.current) return

    const map = L.map(el, {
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
    resizeObserver.observe(el)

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
    }
  }, [containerRef, geoData.province])

  // Fly/Zoom map when selection changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const animateDuration = prefersReducedMotion() ? 0 : 0.45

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
            duration: animateDuration,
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
            duration: animateDuration,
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

  const zoomToProvinceBounds = () => {
    const map = mapRef.current
    const prov = provinceLayerRef.current
    if (map && prov) {
      map.flyToBounds(prov.getBounds(), {
        padding: [28, 28],
        duration: prefersReducedMotion() ? 0 : 0.45,
      })
    }
  }

  const zoomToMinZoom = (targetZoom: number) => {
    const map = mapRef.current
    if (map && map.getZoom() < targetZoom) {
      map.setZoom(targetZoom)
    }
  }

  return {
    mapRef,
    provinceLayerRef,
    currentZoom,
    zoomToProvinceBounds,
    zoomToMinZoom,
  }
}
