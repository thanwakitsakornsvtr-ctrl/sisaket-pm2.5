import fs from 'node:fs'
import { SERVER_ENV } from '../config/env.js'

export interface GeoProps {
  code: string
  province_code?: string
  district_code?: string
  name_th: string
  name_en: string
}

export interface GeoFeature {
  type: 'Feature'
  properties: GeoProps
  geometry: GeoJSONGeometry
}

export interface GeoJSONGeometry {
  type: 'Polygon' | 'MultiPolygon'
  coordinates: number[][][] | number[][][][]
}

export interface GeoCollection {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

let cachedProv: GeoCollection | null = null
let cachedDist: GeoCollection | null = null
let cachedSub: GeoCollection | null = null

export function loadSisaketGeo() {
  if (!cachedProv) {
    cachedProv = JSON.parse(
      fs.readFileSync(SERVER_ENV.geojson.provincePath, 'utf8')
    ) as GeoCollection
  }
  if (!cachedDist) {
    cachedDist = JSON.parse(
      fs.readFileSync(SERVER_ENV.geojson.districtsPath, 'utf8')
    ) as GeoCollection
  }
  if (!cachedSub) {
    cachedSub = JSON.parse(
      fs.readFileSync(SERVER_ENV.geojson.subdistrictsPath, 'utf8')
    ) as GeoCollection
  }
  return {
    province: cachedProv,
    districts: cachedDist,
    subdistricts: cachedSub,
  }
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function pointInGeometry(
  lng: number,
  lat: number,
  geometry: GeoJSONGeometry
): boolean {
  if (geometry.type === 'Polygon') {
    const coords = geometry.coordinates as number[][][]
    if (!pointInRing(lng, lat, coords[0])) return false
    for (let h = 1; h < coords.length; h++) {
      if (pointInRing(lng, lat, coords[h])) return false
    }
    return true
  }

  const polys = geometry.coordinates as number[][][][]
  for (const poly of polys) {
    if (pointInRing(lng, lat, poly[0])) {
      let inHole = false
      for (let h = 1; h < poly.length; h++) {
        if (pointInRing(lng, lat, poly[h])) {
          inHole = true
          break
        }
      }
      if (!inHole) return true
    }
  }
  return false
}

export function getCentroid(geometry: GeoJSONGeometry): {
  lat: number
  lng: number
} {
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity

  const visit = (pt: number[]) => {
    const [lng, lat] = pt
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }

  if (geometry.type === 'Polygon') {
    ;(geometry.coordinates as number[][][]).forEach((ring) =>
      ring.forEach(visit)
    )
  } else {
    ;(geometry.coordinates as number[][][][]).forEach((poly) =>
      poly.forEach((ring) => ring.forEach(visit))
    )
  }

  return {
    lat: Number(((minLat + maxLat) / 2).toFixed(4)),
    lng: Number(((minLng + maxLng) / 2).toFixed(4)),
  }
}

export function locatePointInSisaket(lat: number, lng: number) {
  const { districts, subdistricts } = loadSisaketGeo()
  const dist = districts.features.find((f) =>
    pointInGeometry(lng, lat, f.geometry)
  )
  if (!dist) return null
  const sub = subdistricts.features.find((f) =>
    pointInGeometry(lng, lat, f.geometry)
  )
  return {
    district: dist.properties,
    subdistrict: sub?.properties ?? null,
  }
}
