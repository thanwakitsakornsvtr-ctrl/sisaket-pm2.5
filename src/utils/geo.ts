import type { GeoCollection } from '../types/pm25'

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
  geometry: GeoJSON.Geometry
): boolean {
  if (geometry.type === 'Polygon') {
    if (!pointInRing(lng, lat, geometry.coordinates[0])) return false
    for (let h = 1; h < geometry.coordinates.length; h++) {
      if (pointInRing(lng, lat, geometry.coordinates[h])) return false
    }
    return true
  }

  if (geometry.type === 'MultiPolygon') {
    for (const poly of geometry.coordinates) {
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
  }
  return false
}

export function findFeatureContainingPoint(
  lng: number,
  lat: number,
  collection: GeoCollection
) {
  return collection.features.find((f) => pointInGeometry(lng, lat, f.geometry))
}

export function getGeometryCentroid(geometry: GeoJSON.Geometry): {
  lat: number
  lng: number
} {
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity

  const visitCoord = (coord: number[]) => {
    const [lng, lat] = coord
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }

  if (geometry.type === 'Polygon') {
    geometry.coordinates.forEach((ring) => ring.forEach(visitCoord))
  } else if (geometry.type === 'MultiPolygon') {
    geometry.coordinates.forEach((poly) =>
      poly.forEach((ring) => ring.forEach(visitCoord))
    )
  }

  if (!Number.isFinite(minLat) || !Number.isFinite(minLng)) {
    return { lat: 15.05, lng: 104.33 }
  }
  return {
    lat: Number(((minLat + maxLat) / 2).toFixed(4)),
    lng: Number(((minLng + maxLng) / 2).toFixed(4)),
  }
}
