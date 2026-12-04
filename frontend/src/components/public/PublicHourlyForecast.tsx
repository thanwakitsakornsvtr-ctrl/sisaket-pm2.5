import { Clock, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react'
import type { ActivityWindow, OpenMeteoHourlyPoint } from '../../types/pm25'

interface PublicHourlyForecastProps {
  currentPm25: number
  forecast: {
    currentPm25: number | null
    hourly: OpenMeteoHourlyPoint[]
    activityWindows: ActivityWindow[]
  }
}

function findBestWindow(windows: ActivityWindow[]): ActivityWindow | null {
  return windows.reduce<ActivityWindow | null>((best, current) => {
    if (current.avgCamsPm25 === null) return best
    if (!best || best.avgCamsPm25 === null) return current
    return current.avgCamsPm25 < best.avgCamsPm25 ? current : best
  }, null)
}

function getWindowIcon(label: string) {
  if (label.includes('เช้ามืด')) return <Sunrise size={15} aria-hidden="true" />
  if (label.includes('สาย')) return <Sun size={15} aria-hidden="true" />
  if (label.includes('บ่าย')) return <Sunset size={15} aria-hidden="true" />
  return <Moon size={15} aria-hidden="true" />
}

function getPmDotColor(pm: number): string {
  if (pm <= 15) return '#38bdf8'
  if (pm <= 25) return '#34d399'
  if (pm <= 37.5) return '#fbbf24'
  if (pm <= 75) return '#fb923c'
  return '#f87171'
}

function splitWindowLabel(label: string): { title: string; timeRange: string } {
  const openIdx = label.indexOf('(')
  if (openIdx === -1) return { title: label, timeRange: '' }
  return {
    title: label.slice(0, openIdx).trim(),
    timeRange: label.slice(openIdx).replace(/[()]/g, '').trim(),
  }
}

export function PublicHourlyForecast({
  currentPm25,
  forecast,
}: PublicHourlyForecastProps) {
  const validPoints = forecast.hourly.filter(
    (p): p is OpenMeteoHourlyPoint & { pm25: number } => p.pm25 !== null
  )
  const bestWindow = findBestWindow(forecast.activityWindows)

  // Sample upcoming 3-hour forecast slots for horizontal Weather-App strip
  const upcomingSlots = validPoints
    .filter((p) => p.isForecast)
    .filter((_, idx) => idx % 3 === 0)
    .slice(0, 8)

  const width = 680
  const height = 126
  const padX = 18
  const padTop = 34
  const padBottom = 10

  const allValues = [...validPoints.map((p) => p.pm25), currentPm25]
  const minVal = Math.max(0, Math.min(...allValues) - 2)
  const maxVal = Math.max(...allValues, 18) + 3
  const span = maxVal - minVal || 1

  const toX = (idx: number) =>
    validPoints.length > 1
      ? padX + (idx / (validPoints.length - 1)) * (width - padX * 2)
      : width / 2
  const toY = (val: number) =>
    height - padBottom - ((val - minVal) / span) * (height - padTop - padBottom)

  const pastCount = validPoints.filter((p) => !p.isForecast).length
  const nowIdx = Math.max(0, Math.min(validPoints.length - 1, pastCount - 1))
  const nowX = toX(nowIdx)
  const liveY = toY(currentPm25)

  const linePath =
    validPoints.length >= 2
      ? validPoints
          .map(
            (p, i) =>
              `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.pm25).toFixed(1)}`
          )
          .join(' ')
      : ''

  const areaPath =
    validPoints.length >= 2
      ? `${linePath} L ${toX(validPoints.length - 1).toFixed(1)} ${(height - padBottom).toFixed(1)} L ${toX(0).toFixed(1)} ${(height - padBottom).toFixed(1)} Z`
      : ''

  const tickIndices =
    validPoints.length >= 5
      ? [0, Math.floor(validPoints.length * 0.25), nowIdx, Math.floor(validPoints.length * 0.75), validPoints.length - 1]
      : []

  const clampedBadgeX = Math.max(76, Math.min(width - 76, nowX))

  return (
    <section className="weather-panel">
      <div className="weather-panel-header">
        <div>
          <h3 className="weather-panel-title">
            <Clock size={16} aria-hidden="true" />
            พยากรณ์ฝุ่นรายชั่วโมง &amp; ช่วงเวลาน่าออกบ้าน (48 ชม.)
          </h3>
          <p className="weather-panel-subtitle">
            เส้นแนวโน้มแบบจำลอง CAMS เทียบกับจุดตรวจวัด GISTDA ปัจจุบัน
          </p>
        </div>

        {bestWindow && (
          <div className="best-window-pill">
            <Sparkles size={14} aria-hidden="true" />
            <span className="tabular-nums">
              ช่วงดีสุด: {splitWindowLabel(bestWindow.windowLabel).title} (~{bestWindow.avgCamsPm25} µg/m³)
            </span>
          </div>
        )}
      </div>

      {/* Weather-App Smooth Gradient Area Curve (Screen 4 style) */}
      {validPoints.length >= 2 && (
        <div className="weather-curve-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="weather-curve-svg"
            role="img"
            aria-label="กราฟพยากรณ์ฝุ่น PM2.5 ราย 48 ชั่วโมง"
          >
            <defs>
              <linearGradient id="pmCurveArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <path d={areaPath} fill="url(#pmCurveArea)" />
            <path
              d={linePath}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <line
              x1={nowX}
              y1={24}
              x2={nowX}
              y2={height - padBottom}
              stroke="var(--border-strong)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />

            <rect
              x={clampedBadgeX - 66}
              y={4}
              width="132"
              height="20"
              rx="10"
              fill="var(--bg-surface)"
              stroke="var(--accent-primary)"
              strokeWidth="1"
            />
            <text
              x={clampedBadgeX}
              y={17.5}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--accent-primary)"
            >
              ตอนนี้ {currentPm25.toFixed(1)} µg/m³
            </text>

            <circle cx={nowX} cy={liveY} r="7.5" fill="var(--accent-subtle)" />
            <circle
              cx={nowX}
              cy={liveY}
              r="4.5"
              fill="var(--accent-primary)"
              stroke="var(--bg-surface)"
              strokeWidth="2"
            />
          </svg>

          {tickIndices.length > 0 && (
            <div className="weather-curve-ticks tabular-nums" aria-hidden="true">
              {tickIndices.map((idx) => {
                const pt = validPoints[idx]
                if (!pt) return null
                return (
                  <span key={`${idx}-${pt.time}`}>
                    {idx === nowIdx ? 'ตอนนี้' : pt.time.slice(11, 16)}
                  </span>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Time-of-Day Activity Windows */}
      <div className="weather-windows-row">
        {forecast.activityWindows.map((w) => {
          const { title, timeRange } = splitWindowLabel(w.windowLabel)
          return (
            <div key={w.windowLabel} className={`weather-window-card ${w.status}`}>
              <div className="weather-window-top">
                <span className="weather-window-label">
                  {getWindowIcon(w.windowLabel)}
                  {title}
                </span>
                <strong className="tabular-nums weather-window-val">
                  {w.avgCamsPm25 !== null ? `~${w.avgCamsPm25} µg/m³` : '—'}
                </strong>
              </div>
              {timeRange && (
                <span className="weather-window-time tabular-nums">{timeRange}</span>
              )}
              <p className="weather-window-advice">{w.advice}</p>
            </div>
          )
        })}
      </div>

      {/* Horizontal Hourly Forecast Strip (Screens 1-3 style) */}
      {upcomingSlots.length > 0 && (
        <div className="weather-hourly-strip" aria-label="พยากรณ์ราย 3 ชั่วโมงถัดไป">
          <div className="weather-hour-pill active">
            <span className="weather-hour-time">ตอนนี้</span>
            <span
              className="weather-hour-dot"
              style={{ background: getPmDotColor(currentPm25) }}
              aria-hidden="true"
            />
            <strong className="tabular-nums">{currentPm25.toFixed(1)}</strong>
            <span className="weather-hour-unit">µg/m³</span>
          </div>

          {upcomingSlots.map((slot) => (
            <div key={slot.time} className="weather-hour-pill">
              <span className="weather-hour-time tabular-nums">
                {slot.time.slice(11, 16)}
              </span>
              <span
                className="weather-hour-dot"
                style={{ background: getPmDotColor(slot.pm25) }}
                aria-hidden="true"
              />
              <strong className="tabular-nums">{slot.pm25.toFixed(1)}</strong>
              <span className="weather-hour-unit">µg/m³</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
