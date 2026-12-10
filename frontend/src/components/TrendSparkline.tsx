import type { OpenMeteoHourlyPoint } from '../types/pm25'

interface TrendSparklineProps {
  hourly: OpenMeteoHourlyPoint[]
  gistdaValue: number
  height?: number
}

export function TrendSparkline({
  hourly,
  gistdaValue,
  height = 96,
}: TrendSparklineProps) {
  const validPoints = hourly.filter(
    (p): p is OpenMeteoHourlyPoint & { pm25: number } => p.pm25 !== null
  )

  if (validPoints.length < 2) {
    return (
      <div className="subtle-meta">
        ยังไม่มีข้อมูลอนุกรมเวลาเพียงพอสำหรับแสดงกราฟแนวโน้ม
      </div>
    )
  }

  const width = 360
  const padX = 10
  const padY = 16
  const allValues = [...validPoints.map((p) => p.pm25), gistdaValue]
  const minVal = Math.max(0, Math.min(...allValues) - 2)
  const maxVal = Math.max(...allValues, 15) + 2
  const span = maxVal - minVal || 1

  const toX = (idx: number) =>
    padX + (idx / (validPoints.length - 1)) * (width - padX * 2)
  const toY = (val: number) =>
    height - padY - ((val - minVal) / span) * (height - padY * 2)

  const pastPoints = validPoints.filter((p) => !p.isForecast)
  const forecastPoints = validPoints.filter((p) => p.isForecast)

  const buildPath = (pts: typeof validPoints, startIndex: number) =>
    pts
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(startIndex + i).toFixed(1)} ${toY(p.pm25).toFixed(1)}`
      )
      .join(' ')

  const pastPath = buildPath(pastPoints, 0)
  const nowIdx = Math.max(0, pastPoints.length - 1)
  const forecastCombined =
    pastPoints.length > 0 && forecastPoints.length > 0
      ? [pastPoints[pastPoints.length - 1], ...forecastPoints]
      : forecastPoints
  const forecastPath = buildPath(forecastCombined, nowIdx)

  const nowX = toX(nowIdx)
  const gistdaY = toY(gistdaValue)
  const camsNow = pastPoints[nowIdx]?.pm25 ?? validPoints[nowIdx]?.pm25
  const camsNowY = camsNow !== undefined ? toY(camsNow) : null

  const labelOnLeft = nowX > width * 0.6
  const labelX = labelOnLeft ? nowX - 7 : nowX + 7
  const labelAnchor = labelOnLeft ? 'end' : 'start'

  const firstLabel = validPoints[0].time.slice(5, 16).replace('T', ' ')
  const lastLabel = validPoints[validPoints.length - 1].time
    .slice(5, 16)
    .replace('T', ' ')

  return (
    <div style={{ width: '100%' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: `${height}px`, display: 'block' }}
        role="img"
        aria-label="กราฟแนวโน้มรายชั่วโมงและพยากรณ์ 3 ชั่วโมงของ GISTDA"
      >
        <line
          x1={nowX}
          y1={4}
          x2={nowX}
          y2={height - 4}
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {pastPath && (
          <path
            d={pastPath}
            fill="none"
            stroke="#0f766e"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {forecastPath && (
          <path
            d={forecastPath}
            fill="none"
            stroke="#6366f1"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {camsNowY !== null && (
          <circle
            cx={nowX}
            cy={camsNowY}
            r="3.2"
            fill="#0f766e"
            stroke="var(--bg-surface)"
            strokeWidth="1.5"
          />
        )}

        <circle cx={nowX} cy={gistdaY} r="7" fill="rgba(3, 105, 161, 0.18)" />
        <circle
          cx={nowX}
          cy={gistdaY}
          r="4.2"
          fill="var(--accent-primary)"
          stroke="var(--bg-surface)"
          strokeWidth="1.8"
        />
        <text
          x={labelX}
          y={Math.max(12, gistdaY - 5)}
          textAnchor={labelAnchor}
          fontSize="11"
          fontWeight="700"
          fill="var(--accent-primary)"
        >
          GISTDA {gistdaValue.toFixed(1)}
        </text>
      </svg>
      <div
        className="tabular-nums"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '0.76rem',
          color: 'var(--text-muted)',
          marginTop: '4px',
        }}
      >
        <span>{firstLabel}</span>
        <span style={{ display: 'inline-flex', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ color: '#0f766e', fontWeight: 600 }}>— ย้อนหลัง (GISTDA)</span>
          <span style={{ color: '#6366f1', fontWeight: 600 }}>--- พยากรณ์ +3 ชม. (GISTDA)</span>
          <span style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>
            ● ล่าสุด (GISTDA)
          </span>
        </span>
        <span>{lastLabel}</span>
      </div>
    </div>
  )
}
