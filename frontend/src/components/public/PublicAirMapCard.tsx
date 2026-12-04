import { useMemo, useState } from 'react'
import { Map as MapIcon, Maximize2, Radio } from 'lucide-react'
import type { GeoCollection, PublicMapSummaryPayload } from '../../types/pm25'
import { SlideOverDrawer } from '../ui/SlideOverDrawer'

interface PublicAirMapCardProps {
  geo: GeoCollection | null
  summary: PublicMapSummaryPayload | null
  activeAreaCode: string
  activeParentCode: string
  onSelectAmphoe: (areaCode: string, nameTh: string) => void
}

function projectRing(
  ring: number[][],
  project: (lng: number, lat: number) => [number, number]
): string {
  return ring
    .map((pt, i) => {
      const [x, y] = project(pt[0], pt[1])
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ') + ' Z'
}

function geometryToSvgPath(
  geometry: GeoJSON.Geometry,
  project: (lng: number, lat: number) => [number, number]
): string {
  if (geometry.type === 'Polygon') {
    return (geometry.coordinates as number[][][])
      .map((ring) => projectRing(ring, project))
      .join(' ')
  }
  if (geometry.type === 'MultiPolygon') {
    return (geometry.coordinates as number[][][][])
      .map((poly) => poly.map((ring) => projectRing(ring, project)).join(' '))
      .join(' ')
  }
  return ''
}

export function PublicAirMapCard({
  geo,
  summary,
  activeAreaCode,
  activeParentCode,
  onSelectAmphoe,
}: PublicAirMapCardProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [hoveredCode, setHoveredCode] = useState<string | null>(null)

  const highlightedAmphoeCode =
    activeParentCode || (activeAreaCode.length === 4 ? activeAreaCode : '')

  const summaryByCode = useMemo(() => {
    const map = new Map<string, PublicMapSummaryPayload['amphoes'][number]>()
    for (const item of summary?.amphoes ?? []) {
      map.set(item.areaCode, item)
    }
    return map
  }, [summary])

  const { paths, projectPoint } = useMemo(() => {
    if (!geo || geo.features.length === 0) {
      return {
        paths: [] as Array<{ code: string; nameTh: string; d: string }>,
        projectPoint: (_lng: number, _lat: number): [number, number] => [0, 0],
      }
    }

    let minLng = Infinity
    let maxLng = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity

    const visitPt = (pt: number[]) => {
      if (pt[0] < minLng) minLng = pt[0]
      if (pt[0] > maxLng) maxLng = pt[0]
      if (pt[1] < minLat) minLat = pt[1]
      if (pt[1] > maxLat) maxLat = pt[1]
    }

    for (const f of geo.features) {
      if (f.geometry.type === 'Polygon') {
        ;(f.geometry.coordinates as number[][][]).forEach((r) => r.forEach(visitPt))
      } else if (f.geometry.type === 'MultiPolygon') {
        ;(f.geometry.coordinates as number[][][][]).forEach((p) =>
          p.forEach((r) => r.forEach(visitPt))
        )
      }
    }

    const svgW = 360
    const svgH = 300
    const pad = 16
    const lngSpan = maxLng - minLng || 1
    const latSpan = maxLat - minLat || 1
    const scale = Math.min((svgW - pad * 2) / lngSpan, (svgH - pad * 2) / latSpan)
    const offsetX = (svgW - lngSpan * scale) / 2
    const offsetY = (svgH - latSpan * scale) / 2

    const project = (lng: number, lat: number): [number, number] => [
      offsetX + (lng - minLng) * scale,
      svgH - offsetY - (lat - minLat) * scale,
    ]

    const computed = geo.features.map((f) => ({
      code: f.properties.code,
      nameTh: f.properties.name_th,
      d: geometryToSvgPath(f.geometry, project),
    }))

    return { paths: computed, projectPoint: project }
  }, [geo])

  const hoveredItem = hoveredCode ? summaryByCode.get(hoveredCode) : null

  const renderSvgMap = (interactiveLarge: boolean) => (
    <svg
      viewBox="0 0 360 300"
      className={interactiveLarge ? 'public-map-svg-lg' : 'public-map-svg'}
      role="img"
      aria-label="แผนที่คุณภาพอากาศ PM2.5 ทั้ง 22 อำเภอ จังหวัดศรีสะเกษ"
    >
      {paths.map((item) => {
        const amphoe = summaryByCode.get(item.code)
        const isSelected = item.code === highlightedAmphoeCode
        const isHovered = item.code === hoveredCode
        return (
          <path
            key={item.code}
            d={item.d}
            fill={amphoe?.color ?? 'var(--bg-inset)'}
            fillOpacity={isSelected ? 0.96 : isHovered ? 0.88 : 0.74}
            stroke={isSelected ? '#ffffff' : 'var(--bg-canvas)'}
            strokeWidth={isSelected ? 2.4 : 1}
            className="public-map-district"
            tabIndex={0}
            aria-label={`อ.${item.nameTh} ${amphoe ? `${amphoe.pm25.toFixed(1)} µg/m³` : ''}`}
            onMouseEnter={() => setHoveredCode(item.code)}
            onMouseLeave={() => setHoveredCode(null)}
            onClick={() => {
              onSelectAmphoe(item.code, item.nameTh)
              if (drawerOpen) setDrawerOpen(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectAmphoe(item.code, item.nameTh)
                if (drawerOpen) setDrawerOpen(false)
              }
            }}
          />
        )
      })}

      {(summary?.groundSensors ?? []).map((s) => {
        const [cx, cy] = projectPoint(s.lng, s.lat)
        return (
          <circle
            key={s.id}
            cx={cx}
            cy={cy}
            r={interactiveLarge ? 4.2 : 3}
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="1.2"
          >
            <title>{s.nameTh}</title>
          </circle>
        )
      })}
    </svg>
  )

  return (
    <>
      <section className="weather-panel public-map-card">
        <div className="weather-panel-header">
          <div>
            <h3 className="weather-panel-title">
              <MapIcon size={16} aria-hidden="true" />
              เรดาร์ฝุ่น 22 อำเภอ จ.ศรีสะเกษ
            </h3>
            <p className="weather-panel-subtitle">
              {hoveredItem
                ? `อ.${hoveredItem.nameTh}: ${hoveredItem.pm25.toFixed(1)} µg/m³ (${hoveredItem.labelTh})`
                : 'กดที่อำเภอบนแผนที่เพื่อสลับดูข้อมูลทันที'}
            </p>
          </div>

          <button
            type="button"
            className="hero-icon-pill"
            onClick={() => setDrawerOpen(true)}
            disabled={!geo || !summary}
          >
            <Maximize2 size={13} />
            ดูเต็มจอ
          </button>
        </div>

        <div className="public-map-stage">
          {geo && summary ? (
            renderSvgMap(false)
          ) : (
            <div className="subtle-meta" style={{ padding: '48px 16px', textAlign: 'center' }}>
              กำลังเตรียมแผนที่คุณภาพอากาศ...
            </div>
          )}

          <div className="public-map-legend">
            {[
              { color: '#0284c7', label: 'ดีมาก' },
              { color: '#059669', label: 'ดี' },
              { color: '#d97706', label: 'ปานกลาง' },
              { color: '#ea580c', label: 'เริ่มมีผลฯ' },
              { color: '#dc2626', label: 'มีผลกระทบฯ' },
            ].map((item) => (
              <span key={item.label} className="public-legend-item">
                <span className="public-legend-swatch" style={{ background: item.color }} aria-hidden="true" />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      <SlideOverDrawer
        open={drawerOpen}
        title="แผนที่ PM2.5 สำหรับประชาชน (22 อำเภอ)"
        subtitle="แตะชื่ออำเภอหรือพื้นที่บนแผนที่เพื่อดูคำแนะนำสุขภาพเฉพาะพื้นที่"
        onClose={() => setDrawerOpen(false)}
        width={560}
      >
        <div className="section-stack">
          <div className="public-map-stage public-map-stage-lg">
            {geo && summary && renderSvgMap(true)}
            <div className="public-map-legend" style={{ marginTop: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Radio size={12} aria-hidden="true" /> จุดขาว = เครื่องวัดภาคพื้นดิน ({summary?.groundSensors.length ?? 0} จุด)
              </span>
            </div>
          </div>

          <div className="public-amphoe-rank-list">
            {(summary?.amphoes ?? []).map((a) => (
              <button
                key={a.areaCode}
                type="button"
                className={`public-amphoe-rank-btn ${a.areaCode === highlightedAmphoeCode ? 'active' : ''}`}
                onClick={() => {
                  onSelectAmphoe(a.areaCode, a.nameTh)
                  setDrawerOpen(false)
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '9999px',
                      background: a.color,
                      flexShrink: 0,
                    }}
                  />
                  <strong>อ.{a.nameTh}</strong>
                </span>
                <span className="tabular-nums" style={{ fontWeight: 700, color: a.color }}>
                  {a.pm25.toFixed(1)} µg/m³ • {a.labelTh}
                </span>
              </button>
            ))}
          </div>
        </div>
      </SlideOverDrawer>
    </>
  )
}
