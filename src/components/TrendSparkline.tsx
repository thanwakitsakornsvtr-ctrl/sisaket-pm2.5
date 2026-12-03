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
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        ไม่มีข้อมูลอนุกรมเวลาเพียงพอสำหรับแสดงกราฟ
      </div>
    )
  }

  const width = 360
  const padX = 10
  const padY = 14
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

  // Position text label cleanly to the left or right of nowX so it never clips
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
        aria-label="กราฟแนวโน้ม Open-Meteo CAMS 48 ชั่วโมง เทียบกับจุดค่าล่าสุดของ GISTDA ณ เวลาปัจจุบัน"
      >
        {/* Subtle vertical divider at "Now" */}
        <line
          x1={nowX}
          y1={4}
          x2={nowX}
          y2={height - 4}
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Open-Meteo CAMS past 48h line */}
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

        {/* Open-Meteo CAMS 24h forecast line */}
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

        {/* CAMS current dot */}
        {camsNowY !== null && (
          <circle
            cx={nowX}
            cy={camsNowY}
            r="3.2"
            fill="#0f766e"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        )}

        {/* GISTDA single point-in-time marker at "Now" (no fake 48h flat line) */}
        <circle
          cx={nowX}
          cy={gistdaY}
          r="7"
          fill="rgba(2, 132, 199, 0.18)"
        />
        <circle
          cx={nowX}
          cy={gistdaY}
          r="4.2"
          fill="#0284c7"
          stroke="#ffffff"
          strokeWidth="1.8"
        />
        <text
          x={labelX}
          y={Math.max(11, gistdaY - 5)}
          textAnchor={labelAnchor}
          fontSize="10"
          fontWeight="700"
          fill="#0369a1"
        >
          GISTDA {gistdaValue.toFixed(1)}
        </text>
      </svg>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.35rem',
          fontSize: '0.7rem',
          color: 'var(--text-muted)',
          marginTop: '0.2rem',
        }}
      >
        <span>{firstLabel}</span>
        <span style={{ display: 'inline-flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ color: '#0f766e', fontWeight: 600 }}>— CAMS 48 ชม.</span>
          <span style={{ color: '#6366f1', fontWeight: 600 }}>--- พยากรณ์</span>
          <span style={{ color: '#0284c7', fontWeight: 700 }}>
            ● GISTDA ล่าสุด (จุดเดียว ณ ปัจจุบัน)
          </span>
        </span>
        <span>{lastLabel}</span>
      </div>
    </div>
  )
}
