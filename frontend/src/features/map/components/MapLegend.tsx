import { AQI_LEVELS } from '../../../utils/aqi'

interface MapLegendProps {
  showSensors: boolean
  showHotspots: boolean
  hotspotCount: number
}

export function MapLegend({
  showSensors,
  showHotspots,
  hotspotCount,
}: MapLegendProps) {
  return (
    <div className="map-legend" aria-label="คำอธิบายสัญลักษณ์บนแผนที่">
      <strong style={{ whiteSpace: 'nowrap' }}>เกณฑ์ PM2.5 (µg/m³)</strong>
      <div className="legend-items tabular-nums">
        {AQI_LEVELS.map((lvl) => (
          <div key={lvl.key} className="legend-item">
            <span className="legend-swatch" style={{ background: lvl.fillColor }} />
            <strong>{lvl.rangeText}</strong>
            <span style={{ color: 'var(--text-secondary)' }}>{lvl.labelTh}</span>
          </div>
        ))}
        {showSensors && (
          <>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#7c3aed' }} />
              <strong>Air4Thai</strong>
            </div>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#0f766e' }} />
              <strong>DustBoy</strong>
            </div>
          </>
        )}
        {showHotspots && hotspotCount > 0 && (
          <div className="legend-item">
            <span className="legend-dot" style={{ background: '#dc2626' }} />
            <strong>Hotspot</strong>
          </div>
        )}
      </div>
    </div>
  )
}
