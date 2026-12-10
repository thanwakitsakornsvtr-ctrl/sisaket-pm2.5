import { Clock, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react'
import type { ActivityWindow, OpenMeteoHourlyPoint } from '../../types/pm25'
import {
  buildHourlyCurveTicks,
  computeTimeAlignedX,
  formatHourClock,
  type ValidHourlyPoint,
} from '../../utils/hourlyChart.ts'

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
    (p): p is ValidHourlyPoint => p.pm25 !== null
  )
  const bestWindow = findBestWindow(forecast.activityWindows)

  // Show upcoming hourly forecast slots (GISTDA provides up to +3h forecast)
  const upcomingSlots = validPoints.filter((p) => p.isForecast).slice(0, 8)

  const width = 900
  const height = 166
  const padX = 28
  const padTop = 38
  const padBottom = 28
  const axisY = height - padBottom

  const allValues = [...validPoints.map((p) => p.pm25), currentPm25]
  const minVal = Math.max(0, Math.min(...allValues) - 2)
  const maxVal = Math.max(...allValues, 18) + 3
  const span = maxVal - minVal || 1

  const toX = computeTimeAlignedX(validPoints, padX, width)
  const toY = (val: number) =>
    axisY - ((val - minVal) / span) * (axisY - padTop)

  const pastCount = validPoints.filter((p) => !p.isForecast).length
  const nowIdx =
    pastCount > 0 ? Math.min(validPoints.length - 1, pastCount - 1) : 0
  const nowX = toX(nowIdx)
  const liveY = toY(currentPm25)

  const buildSegmentPath = (startIdx: number, endIdx: number) => {
    if (endIdx <= startIdx) return ''
    const parts: string[] = []
    for (let i = startIdx; i <= endIdx; i++) {
      parts.push(
        `${i === startIdx ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(validPoints[i].pm25).toFixed(1)}`
      )
    }
    return parts.join(' ')
  }

  const pastLinePath =
    validPoints.length >= 2 && nowIdx > 0 ? buildSegmentPath(0, nowIdx) : ''
  const pastAreaPath = pastLinePath
    ? `${pastLinePath} L ${toX(nowIdx).toFixed(1)} ${axisY.toFixed(1)} L ${toX(0).toFixed(1)} ${axisY.toFixed(1)} Z`
    : ''

  const forecastLinePath =
    validPoints.length >= 2 && nowIdx < validPoints.length - 1
      ? buildSegmentPath(nowIdx, validPoints.length - 1)
      : ''
  const forecastAreaPath = forecastLinePath
    ? `${forecastLinePath} L ${toX(validPoints.length - 1).toFixed(1)} ${axisY.toFixed(1)} L ${toX(nowIdx).toFixed(1)} ${axisY.toFixed(1)} Z`
    : ''

  const ticks = buildHourlyCurveTicks({
    points: validPoints,
    nowIdx,
    toX,
    width,
    padX,
    minGapPx: 74,
  })

  const clampedBadgeX = Math.max(76, Math.min(width - 76, nowX))

  return (
    <section className="weather-panel">
      <div className="weather-panel-header">
        <div>
          <h3 className="weather-panel-title">
            <Clock size={16} aria-hidden="true" />
            แนวโน้ม &amp; พยากรณ์ฝุ่นรายชั่วโมง (GISTDA)
          </h3>
          <p className="weather-panel-subtitle">
            ข้อมูลรายชั่วโมงย้อนหลัง 24 ชม. และพยากรณ์ล่วงหน้า 3 ชม. จาก GISTDA (บันทึกในฐานข้อมูล)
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

      {/* Time-aligned area curve: solid past 24h + dashed +3h forecast */}
      {validPoints.length >= 2 && (
        <div className="weather-curve-wrap">
          <div className="weather-curve-legend tabular-nums" aria-hidden="true">
            <span className="weather-curve-legend-item">
              <span className="weather-curve-swatch-solid" />
              ย้อนหลังรายชม.
            </span>
            {forecastLinePath && (
              <span className="weather-curve-legend-item">
                <span className="weather-curve-swatch-dashed" />
                พยากรณ์ +3 ชม.
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="weather-curve-svg"
            role="img"
            aria-label="กราฟแนวโน้มและพยากรณ์ฝุ่น PM2.5 รายชั่วโมง GISTDA"
          >
            <defs>
              <linearGradient id="pmCurveArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.30" />
                <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="pmForecastArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Baseline axis */}
            <line
              x1={padX}
              y1={axisY}
              x2={width - padX}
              y2={axisY}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />

            {pastAreaPath && <path d={pastAreaPath} fill="url(#pmCurveArea)" />}
            {forecastAreaPath && (
              <path d={forecastAreaPath} fill="url(#pmForecastArea)" />
            )}

            {pastLinePath && (
              <path
                d={pastLinePath}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {forecastLinePath && (
              <path
                d={forecastLinePath}
                fill="none"
                stroke="#6366f1"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Forecast hour dots */}
            {validPoints.map((pt, i) =>
              i > nowIdx ? (
                <circle
                  key={pt.time}
                  cx={toX(i)}
                  cy={toY(pt.pm25)}
                  r="3.2"
                  fill="#6366f1"
                  stroke="var(--bg-surface)"
                  strokeWidth="1.5"
                />
              ) : null
            )}

            {/* Exact "Now" vertical reference line */}
            <line
              x1={nowX}
              y1={25}
              x2={nowX}
              y2={axisY}
              stroke="var(--border-strong)"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />

            <rect
              x={clampedBadgeX - 66}
              y={4}
              width="132"
              height="21"
              rx="10.5"
              fill="var(--bg-surface)"
              stroke="var(--accent-primary)"
              strokeWidth="1"
            />
            <text
              x={clampedBadgeX}
              y={18}
              textAnchor="middle"
              fontSize="11.5"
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

            {/* Aligned X-axis tick marks and time labels */}
            {ticks.map((tick) => (
              <g key={`${tick.index}-${tick.label}`}>
                <line
                  x1={tick.x}
                  y1={axisY}
                  x2={tick.x}
                  y2={axisY + 4}
                  stroke={tick.isNow ? 'var(--accent-primary)' : 'var(--border-strong)'}
                  strokeWidth={tick.isNow ? '1.5' : '1'}
                />
                <text
                  x={tick.x}
                  y={axisY + 18}
                  textAnchor={tick.anchor}
                  fontSize="11.5"
                  fontWeight={tick.isNow ? '700' : '500'}
                  fill={tick.isNow ? 'var(--accent-primary)' : 'var(--text-muted)'}
                >
                  {tick.label}
                </text>
              </g>
            ))}
          </svg>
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

      {/* Horizontal Hourly Forecast Strip */}
      {upcomingSlots.length > 0 && (
        <div className="weather-hourly-strip" aria-label="พยากรณ์รายชั่วโมงถัดไป (GISTDA)">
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
                {formatHourClock(slot.time)}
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
