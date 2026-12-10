import type { KeyboardEvent } from 'react'
import type { GistdaHourlyPoint } from '../../types/pm25'
import { getAqiLevel } from '../../utils/aqi'

interface GistdaHourlyLineChartProps {
  points: GistdaHourlyPoint[]
  selectedIndex: number | null
  onSelectIndex: (index: number | null) => void
  showAvg24h: boolean
  onToggleAvg24h: () => void
}

export function formatGistdaTimestamp(recordedAt: string): {
  dateShort: string
  dateFull: string
  hourLabel: string
  fullLabel: string
} {
  const m = recordedAt.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (!m) {
    return {
      dateShort: recordedAt,
      dateFull: recordedAt,
      hourLabel: '',
      fullLabel: recordedAt,
    }
  }
  const [, yyyy, mm, dd, hh, min] = m
  const beYear = Number(yyyy) + 543
  const dateShort = `${dd}/${mm}`
  const dateFull = `${dd}/${mm}/${beYear}`
  const hourLabel = `${hh}:${min}`
  return {
    dateShort,
    dateFull,
    hourLabel,
    fullLabel: `${dateFull} ${hourLabel} น.`,
  }
}

export function GistdaHourlyLineChart({
  points,
  selectedIndex,
  onSelectIndex,
  showAvg24h,
  onToggleAvg24h,
}: GistdaHourlyLineChartProps) {
  if (points.length === 0) return null

  const activeIdx =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < points.length
      ? selectedIndex
      : points.length - 1

  const activePoint = points[activeIdx]
  const prevPoint = activeIdx > 0 ? points[activeIdx - 1] : null
  const delta = prevPoint ? activePoint.pm25 - prevPoint.pm25 : null
  const activeAqi = getAqiLevel(activePoint.pm25)
  const activeFmt = formatGistdaTimestamp(activePoint.recordedAt)

  if (points.length === 1) {
    return (
      <div className="trust-note-box tabular-nums">
        <span>
          มีข้อมูล GISTDA รายชั่วโมง <strong>1 จุด</strong> ({activeFmt.fullLabel}): ค่า PM2.5{' '}
          <strong style={{ color: activeAqi.color }}>
            {activePoint.pm25.toFixed(1)} µg/m³
          </strong>{' '}
          (เฉลี่ย 24 ชม. {activePoint.pm25Avg24h.toFixed(1)} µg/m³) — กราฟเส้นจะวาดอัตโนมัติเมื่อสะสมข้อมูลครบ 2 ชั่วโมงขึ้นไป
        </span>
      </div>
    )
  }

  const width = 760
  const height = 290
  const padLeft = 44
  const padRight = 18
  const padTop = 20
  const padBottom = 42
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const valuesForScale = showAvg24h
    ? points.flatMap((p) =>
        p.pm25Avg24h > 0 ? [p.pm25, p.pm25Avg24h] : [p.pm25]
      )
    : points.map((p) => p.pm25)

  const rawMin = Math.min(...valuesForScale)
  const rawMax = Math.max(...valuesForScale, 40)
  const minVal = Math.max(0, Math.floor((rawMin - 3) / 5) * 5)
  const maxVal = Math.ceil((rawMax + 4) / 5) * 5
  const span = maxVal - minVal || 1

  const toX = (i: number) =>
    padLeft + (i / (points.length - 1)) * plotW
  const toY = (v: number) =>
    padTop + plotH - ((v - minVal) / span) * plotH

  const linePath = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.pm25).toFixed(1)}`
    )
    .join(' ')

  const areaPath = `${linePath} L ${toX(points.length - 1).toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${toX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`

  const validAvgPoints = points
    .map((p, i) => ({ ...p, idx: i }))
    .filter((p) => p.pm25Avg24h > 0)

  const avg24hPath =
    showAvg24h && validAvgPoints.length >= 2
      ? validAvgPoints
          .map(
            (p, j) =>
              `${j === 0 ? 'M' : 'L'} ${toX(p.idx).toFixed(1)} ${toY(p.pm25Avg24h).toFixed(1)}`
          )
          .join(' ')
      : null

  const yTickCount = 4
  const yTicks = Array.from({ length: yTickCount + 1 }, (_, i) => {
    const val = minVal + (span * i) / yTickCount
    return { val, y: toY(val) }
  })

  const threshold375 = 37.5
  const showThreshold375 = threshold375 >= minVal && threshold375 <= maxVal
  const threshold375Y = toY(threshold375)

  const threshold25 = 25.0
  const showThreshold25 = threshold25 > minVal + 2 && threshold25 < maxVal - 2
  const threshold25Y = toY(threshold25)

  // Smart X-axis hourly tick spacing (~7-9 labels)
  const targetTickCount = Math.min(9, points.length)
  const tickStep = Math.max(1, Math.ceil((points.length - 1) / (targetTickCount - 1)))
  const xTickIndices: number[] = []
  for (let i = 0; i < points.length; i += tickStep) {
    xTickIndices.push(i)
  }
  if (xTickIndices[xTickIndices.length - 1] !== points.length - 1) {
    const lastPrev = xTickIndices[xTickIndices.length - 1]
    if (points.length - 1 - lastPrev < Math.max(3, tickStep * 0.72)) {
      xTickIndices[xTickIndices.length - 1] = points.length - 1
    } else {
      xTickIndices.push(points.length - 1)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      onSelectIndex(Math.max(0, activeIdx - 1))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      onSelectIndex(Math.min(points.length - 1, activeIdx + 1))
    } else if (e.key === 'Home') {
      e.preventDefault()
      onSelectIndex(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      onSelectIndex(points.length - 1)
    }
  }

  const handlePointerPick = (clientX: number, rect: DOMRect) => {
    if (rect.width <= 0) return
    const relX = ((clientX - rect.left) / rect.width) * width
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX))
    const ratio = (clamped - padLeft) / plotW
    const idx = Math.round(ratio * (points.length - 1))
    onSelectIndex(Math.max(0, Math.min(points.length - 1, idx)))
  }

  const activeX = toX(activeIdx)
  const showAllDots = points.length <= 54

  return (
    <div className="history-chart-box">
      <div className="gistda-inspector-bar tabular-nums" aria-live="polite">
        <div className="gistda-inspector-main">
          <span className="gistda-inspector-time">{activeFmt.fullLabel}</span>
          <span className="gistda-inspector-val" style={{ color: activeAqi.color }}>
            {activePoint.pm25.toFixed(1)} <small>µg/m³</small>
          </span>
          <span
            className="aqi-pill"
            style={{
              backgroundColor: activeAqi.badgeBg,
              color: activeAqi.badgeText,
              borderColor: activeAqi.borderColor,
            }}
          >
            {activeAqi.labelTh}
          </span>
        </div>

        <div className="gistda-inspector-meta">
          {activePoint.pm25Avg24h > 0 && (
            <span>
              เฉลี่ย 24 ชม.: <strong>{activePoint.pm25Avg24h.toFixed(1)}</strong> µg/m³
            </span>
          )}
          {delta !== null && (
            <span>
              เทียบชั่วโมงก่อน:{' '}
              <strong
                style={{
                  color:
                    delta > 0.05
                      ? 'var(--status-danger)'
                      : delta < -0.05
                        ? 'var(--status-success)'
                        : 'var(--text-secondary)',
                }}
              >
                {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)} µg/m³
              </strong>
            </span>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="gistda-hourly-svg"
        role="img"
        tabIndex={0}
        aria-label={`กราฟเส้นค่า PM2.5 รายชั่วโมงจาก GISTDA จำนวน ${points.length} จุดข้อมูล`}
        onKeyDown={handleKeyDown}
        onMouseMove={(e) =>
          handlePointerPick(e.clientX, e.currentTarget.getBoundingClientRect())
        }
        onClick={(e) =>
          handlePointerPick(e.clientX, e.currentTarget.getBoundingClientRect())
        }
        onMouseLeave={() => onSelectIndex(null)}
      >
        <defs>
          <linearGradient id="gistdaHourlyArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Y gridlines */}
        {yTicks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="var(--border-subtle)"
              strokeDasharray={idx === 0 ? undefined : '3 3'}
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={t.y + 3.5}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--text-muted)"
              className="tabular-nums"
            >
              {t.val.toFixed(0)}
            </text>
          </g>
        ))}

        {/* Day boundary vertical cues */}
        {points.map((p, idx) => {
          if (idx === 0) return null
          const curDay = p.recordedAt.slice(0, 10)
          const prevDay = points[idx - 1].recordedAt.slice(0, 10)
          if (curDay === prevDay) return null
          const bx = toX(idx)
          return (
            <line
              key={`day-${p.recordedAt}`}
              x1={bx}
              y1={padTop}
              x2={bx}
              y2={padTop + plotH}
              stroke="var(--border-subtle)"
              strokeWidth="1"
            />
          )
        })}

        {/* Threshold 25.0 (Good/Moderate boundary) */}
        {showThreshold25 && (
          <g>
            <line
              x1={padLeft}
              y1={threshold25Y}
              x2={width - padRight}
              y2={threshold25Y}
              stroke="var(--status-success)"
              strokeOpacity="0.45"
              strokeDasharray="3 4"
              strokeWidth="1.1"
            />
            <text
              x={width - padRight - 2}
              y={threshold25Y - 4}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="600"
              fill="var(--status-success)"
              stroke="var(--bg-surface)"
              strokeWidth="3.5"
              paintOrder="stroke"
            >
              เกณฑ์ดี 25.0
            </text>
          </g>
        )}

        {/* Threshold 37.5 (Thailand standard) */}
        {showThreshold375 && (
          <g>
            <line
              x1={padLeft}
              y1={threshold375Y}
              x2={width - padRight}
              y2={threshold375Y}
              stroke="#ea580c"
              strokeDasharray="5 4"
              strokeWidth="1.4"
            />
            <text
              x={width - padRight - 2}
              y={threshold375Y - 5}
              textAnchor="end"
              fontSize="10"
              fontWeight="700"
              fill="#ea580c"
              stroke="var(--bg-surface)"
              strokeWidth="4"
              paintOrder="stroke"
            >
              เกณฑ์ 37.5 µg/m³
            </text>
          </g>
        )}

        {/* Area & Primary GISTDA Hourly Line */}
        <path d={areaPath} fill="url(#gistdaHourlyArea)" />

        {avg24hPath && (
          <path
            d={avg24hPath}
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.75"
          />
        )}

        <path
          d={linePath}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* X-axis hourly ticks (Hour on line 1, Date on line 2) */}
        {xTickIndices.map((idx, pos) => {
          const fmt = formatGistdaTimestamp(points[idx].recordedAt)
          const tx = toX(idx)
          const anchor =
            idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'
          const prevDate =
            pos > 0
              ? formatGistdaTimestamp(points[xTickIndices[pos - 1]].recordedAt).dateShort
              : ''
          const showDate = pos === 0 || pos === xTickIndices.length - 1 || fmt.dateShort !== prevDate
          return (
            <g key={points[idx].recordedAt}>
              <line
                x1={tx}
                y1={padTop + plotH}
                x2={tx}
                y2={padTop + plotH + 4}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
              <text
                x={tx}
                y={padTop + plotH + 15}
                textAnchor={anchor}
                fontSize="10"
                fontWeight="600"
                fill="var(--text-secondary)"
                className="tabular-nums"
              >
                {fmt.hourLabel || fmt.dateShort}
              </text>
              {showDate && (
                <text
                  x={tx}
                  y={padTop + plotH + 27}
                  textAnchor={anchor}
                  fontSize="9.5"
                  fill="var(--text-muted)"
                  className="tabular-nums"
                >
                  {fmt.dateShort}
                </text>
              )}
            </g>
          )
        })}

        {/* Active Crosshair */}
        <line
          x1={activeX}
          y1={padTop}
          x2={activeX}
          y2={padTop + plotH}
          stroke="var(--border-strong)"
          strokeDasharray="3 2"
          strokeWidth="1.2"
        />

        {/* Data Point Nodes */}
        {points.map((p, i) => {
          const isSelected = i === activeIdx
          if (!showAllDots && !isSelected) return null
          const cx = toX(i)
          const cy = toY(p.pm25)
          const dotColor = getAqiLevel(p.pm25).color
          return (
            <circle
              key={p.recordedAt}
              cx={cx}
              cy={cy}
              r={isSelected ? 5.2 : 3}
              fill={dotColor}
              stroke="var(--bg-surface)"
              strokeWidth={isSelected ? 2 : 1.2}
            />
          )
        })}
      </svg>

      <div className="history-chart-legend">
        <span className="history-legend-item">
          <span className="history-legend-line" style={{ background: 'var(--accent-primary)' }} />
          PM2.5 รายชั่วโมง (GISTDA)
        </span>
        <button
          type="button"
          className="gistda-legend-toggle"
          aria-pressed={showAvg24h}
          onClick={onToggleAvg24h}
        >
          <span
            className="history-legend-dashed"
            style={{ borderTopColor: 'var(--text-muted)' }}
          />
          <span>{showAvg24h ? 'ซ่อน' : 'แสดง'}เส้นเฉลี่ย 24 ชม. (GISTDA)</span>
        </button>
        <span className="history-legend-item">
          <span className="history-legend-dashed" />
          มาตรฐานไทย (37.5 µg/m³)
        </span>
        <span className="subtle-meta tabular-nums" style={{ marginLeft: 'auto' }}>
          ทั้งหมด {points.length} ชั่วโมง • กดลูกศร ← / → เพื่อเลื่อนดูรายชั่วโมง
        </span>
      </div>
    </div>
  )
}
