import type { MapSourceMode } from '../../../types/pm25'
import { AQI_LEVELS } from '../../../utils/aqi'

interface MapLegendProps {
  mapSource: MapSourceMode
  showSensors: boolean
  showHotspots: boolean
  hotspotCount: number
  air4thaiPm25?: number | null
  dustboyLiveCount?: number
  openMeteoPm25?: number | null
}

export function MapLegend({
  mapSource,
  showSensors,
  showHotspots,
  hotspotCount,
  air4thaiPm25,
  dustboyLiveCount = 0,
  openMeteoPm25,
}: MapLegendProps) {
  const showAqiScale =
    mapSource === 'all' ||
    mapSource === 'gistda' ||
    mapSource === 'air4thai' ||
    mapSource === 'dustboy'

  return (
    <div className="map-legend" aria-label="คำอธิบายสัญลักษณ์บนแผนที่">
      <strong style={{ whiteSpace: 'nowrap' }}>
        {mapSource === 'open-meteo'
          ? 'ลม & พยากรณ์ Open-Meteo'
          : mapSource === 'nasa-firms'
            ? 'จุดความร้อน NASA FIRMS'
            : 'เกณฑ์ PM2.5 (µg/m³)'}
      </strong>
      <div className="legend-items tabular-nums">
        {showAqiScale &&
          AQI_LEVELS.map((lvl) => (
            <div key={lvl.key} className="legend-item">
              <span className="legend-swatch" style={{ background: lvl.fillColor }} />
              <strong>{lvl.rangeText}</strong>
              <span style={{ color: 'var(--text-secondary)' }}>{lvl.labelTh}</span>
            </div>
          ))}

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

        {((mapSource === 'all' && showHotspots && hotspotCount > 0) ||
          mapSource === 'nasa-firms') && (
          <div className="legend-item">
            <span className="legend-dot" style={{ background: '#dc2626' }} />
            <strong>Hotspot ({hotspotCount} จุด)</strong>
          </div>
        )}
      </div>
    </div>
  )
}
