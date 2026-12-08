import { Info } from 'lucide-react'
import { AQI_LEVELS, getAqiLevel } from '../../utils/aqi'

interface PublicAqiGuideStripProps {
  currentPm25: number
}

export function PublicAqiGuideStrip({ currentPm25 }: PublicAqiGuideStripProps) {
  const activeLevel = getAqiLevel(currentPm25)

  return (
    <section
      className="weather-panel"
      aria-label="เกณฑ์ค่าฝุ่น PM2.5 และผลกระทบต่อสุขภาพ"
    >
      <div className="weather-panel-header">
        <div>
          <h3 className="weather-panel-title">
            <Info size={17} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
            เกณฑ์ค่าฝุ่น PM2.5 และผลกระทบต่อสุขภาพ
          </h3>
          <p className="weather-panel-subtitle">
            แบ่ง 5 ระดับตามมาตรฐานกรมควบคุมมลพิษ (µg/m³) • พื้นที่นี้อยู่ในระดับ{' '}
            <strong>{activeLevel.labelTh}</strong> ({currentPm25.toFixed(1)} µg/m³)
          </p>
        </div>
      </div>

      <div className="aqi-guide-grid">
        {AQI_LEVELS.map((lvl) => {
          const isCurrent = lvl.key === activeLevel.key
          return (
            <div
              key={lvl.key}
              className={`aqi-guide-card ${isCurrent ? 'current' : ''}`}
              style={
                isCurrent
                  ? {
                      borderColor: lvl.borderColor,
                      background: lvl.badgeBg,
                    }
                  : undefined
              }
            >
              <div className="aqi-guide-top">
                <span className="aqi-guide-title-row">
                  <span
                    className="aqi-guide-dot"
                    style={{ background: lvl.fillColor }}
                    aria-hidden="true"
                  />
                  <strong className="aqi-guide-label">{lvl.labelTh}</strong>
                </span>
                {isCurrent && <span className="aqi-guide-now-tag">ขณะนี้</span>}
              </div>
              <span className="aqi-guide-range tabular-nums">
                {lvl.rangeText} <small>µg/m³</small>
              </span>
              <p className="aqi-guide-desc">{lvl.adviceTh}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
