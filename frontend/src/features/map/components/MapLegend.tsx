import { useState } from 'react'
import { ChevronDown, ChevronUp, Info } from 'lucide-react'
import type {
  DensityStyleMode,
  HotspotTimeWindow,
  MapSourceMode,
} from '../../../types/pm25'
import { AQI_LEVELS } from '../../../utils/aqi'
import {
  HOTSPOT_CONFIDENCE_LEVELS,
  HOTSPOT_FRP_LEVELS,
  HOTSPOT_TIME_WINDOWS,
} from '../../../utils/hotspot'

interface MapLegendProps {
  mapSource: MapSourceMode
  densityMode?: DensityStyleMode
  drawerOpen?: boolean
  showSensors: boolean
  showHotspots: boolean
  hotspotCount: number
  totalHotspotCount?: number
  hotspotWindow?: HotspotTimeWindow
  air4thaiPm25?: number | null
  dustboyLiveCount?: number
  openMeteoPm25?: number | null
}

export function MapLegend({
  mapSource,
  densityMode = 'aqi',
  drawerOpen = false,
  showSensors,
  showHotspots,
  hotspotCount,
  totalHotspotCount,
  hotspotWindow = 'all',
  air4thaiPm25,
  dustboyLiveCount = 0,
  openMeteoPm25,
}: MapLegendProps) {
  const [hotspotGuideOpen, setHotspotGuideOpen] = useState(false)
  const windowLabel =
    HOTSPOT_TIME_WINDOWS.find((w) => w.id === hotspotWindow)?.shortLabel ?? 'ทั้งหมด'

  const showAqiScale =
    mapSource === 'all' ||
    mapSource === 'gistda' ||
    mapSource === 'air4thai' ||
    mapSource === 'dustboy'

  const showDensityScale =
    (mapSource === 'all' || mapSource === 'gistda') && densityMode === 'density'

  return (
    <div
      className={`map-legend ${mapSource === 'nasa-firms' ? 'map-legend-hotspot' : ''} ${drawerOpen ? 'with-drawer-open' : ''}`}
      aria-label="คำอธิบายสัญลักษณ์บนแผนที่"
    >
      {mapSource === 'nasa-firms' && hotspotGuideOpen && (
        <div className="map-hotspot-guide-popover">
          <div className="hotspot-guide-col">
            <div className="hotspot-guide-heading">ความแรงไฟ (FRP • MW)</div>
            <div className="hotspot-guide-list">
              {HOTSPOT_FRP_LEVELS.map((lvl) => (
                <div key={lvl.key} className="hotspot-guide-row">
                  <span
                    className="hotspot-metric-pill"
                    style={{
                      background: lvl.badgeBg,
                      color: lvl.badgeText,
                      borderColor: lvl.borderColor,
                    }}
                  >
                    <span className="hotspot-pill-dot" style={{ background: lvl.color }} />
                    {lvl.rangeText}
                  </span>
                  <span className="hotspot-guide-desc">{lvl.meaningTh}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="hotspot-guide-col">
            <div className="hotspot-guide-heading">ความเชื่อมั่น (Confidence)</div>
            <div className="hotspot-guide-list">
              {HOTSPOT_CONFIDENCE_LEVELS.map((c) => (
                <div key={c.key} className="hotspot-guide-row">
                  <span
                    className="hotspot-metric-pill"
                    style={{
                      background: c.badgeBg,
                      color: c.badgeText,
                      borderColor: c.borderColor,
                    }}
                  >
                    {c.codeText} • {c.shortTh}
                  </span>
                  <span className="hotspot-guide-desc">{c.meaningTh}</span>
                </div>
              ))}
            </div>
            <div className="subtle-meta" style={{ fontSize: '0.72rem', marginTop: '4px' }}>
              Near Real-Time: อาจเกิดแล้ว ~1–4 ชม. (เวลาไทย +7) • แสดง {hotspotCount}
              {totalHotspotCount !== undefined && totalHotspotCount !== hotspotCount
                ? `/${totalHotspotCount}`
                : ''}{' '}
              จุด
            </div>
          </div>
        </div>
      )}

      <div className="map-legend-main-row">
        <strong style={{ whiteSpace: 'nowrap' }}>
          {mapSource === 'open-meteo'
            ? 'ลม & พยากรณ์ Open-Meteo'
            : mapSource === 'nasa-firms'
              ? 'จุดความร้อน NASA FIRMS'
              : showDensityScale
                ? 'ความหนาแน่น PM2.5 (µg/m³)'
                : 'เกณฑ์ PM2.5 (µg/m³)'}
        </strong>
        <div className="legend-items tabular-nums">
          {showDensityScale ? (
            <div className="gistda-density-ramp-wrap" style={{ minWidth: '180px' }}>
              <div className="gistda-density-ramp" />
              <div className="gistda-density-ticks">
                <span>0</span>
                <span>15</span>
                <span>25</span>
                <span>37.5</span>
                <span>60</span>
                <span>90+</span>
              </div>
            </div>
          ) : (
            showAqiScale &&
            AQI_LEVELS.map((lvl) => (
              <div key={lvl.key} className="legend-item">
                <span className="legend-swatch" style={{ background: lvl.fillColor }} />
                <strong>{lvl.rangeText}</strong>
                <span style={{ color: 'var(--text-secondary)' }}>{lvl.labelTh}</span>
              </div>
            ))
          )}

          {(mapSource === 'all' ? showSensors : mapSource === 'air4thai') && (
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#7c3aed' }} />
              <strong>
                Air4Thai
                {mapSource === 'air4thai' && air4thaiPm25 !== null && air4thaiPm25 !== undefined
                  ? ` (${air4thaiPm25.toFixed(1)} µg/m³)`
                  : ''}
              </strong>
            </div>
          )}

          {(mapSource === 'all' ? showSensors : mapSource === 'dustboy') && (
            <>
              <div className="legend-item">
                <span className="legend-dot" style={{ background: '#0f766e' }} />
                <strong>
                  DustBoy{mapSource === 'dustboy' && dustboyLiveCount > 0 ? ` (ค่าจริง ${dustboyLiveCount} จุด)` : ' (ออนไลน์)'}
                </strong>
              </div>
              {mapSource === 'dustboy' && (
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#94a3b8' }} />
                  <span style={{ color: 'var(--text-secondary)' }}>ออฟไลน์/ไม่มีค่าล่าสุด</span>
                </div>
              )}
            </>
          )}

          {mapSource === 'open-meteo' && (
            <>
              <div className="legend-item">
                <strong>ลูกศร: ทิศทางลมที่พุ่งไป + ความเร็ว (km/h)</strong>
              </div>
              {openMeteoPm25 !== null && openMeteoPm25 !== undefined && (
                <div className="legend-item">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    CAMS PM2.5 ปัจจุบัน: <strong>{openMeteoPm25.toFixed(1)} µg/m³</strong>
                  </span>
                </div>
              )}
            </>
          )}

          {mapSource === 'all' && showHotspots && hotspotCount > 0 && (
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#dc2626' }} />
              <strong>
                Hotspot ({hotspotCount} จุด{hotspotWindow !== 'all' ? ` • ${windowLabel}` : ''} • สี/ขนาดตาม MW)
              </strong>
            </div>
          )}

          {mapSource === 'nasa-firms' && (
            <>
              {HOTSPOT_FRP_LEVELS.map((lvl) => (
                <div key={lvl.key} className="legend-item" title={lvl.meaningTh}>
                  <span
                    className="legend-dot"
                    style={{
                      background: lvl.color,
                      width: `${Math.round(lvl.radius * 1.45)}px`,
                      height: `${Math.round(lvl.radius * 1.45)}px`,
                    }}
                  />
                  <strong>{lvl.rangeText}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{lvl.shortTh}</span>
                </div>
              ))}
              <span className="legend-item" style={{ color: 'var(--text-secondary)' }}>
                • อาจเกิดแล้ว ~1–4 ชม. (เวลาไทย)
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ minHeight: '24px', padding: '0 8px', fontSize: '0.74rem' }}
                aria-expanded={hotspotGuideOpen}
                onClick={() => setHotspotGuideOpen((v) => !v)}
              >
                <Info size={12} />
                {hotspotGuideOpen ? 'ซ่อน' : 'คำอธิบาย'}
                {hotspotGuideOpen ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
