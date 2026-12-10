import type { OpenMeteoHourlyPoint } from '../types/pm25'

export interface ValidHourlyPoint extends OpenMeteoHourlyPoint {
  pm25: number
}

export interface HourlyChartTick {
  index: number
  x: number
  label: string
  isNow: boolean
  anchor: 'start' | 'middle' | 'end'
}

/** Format HH:MM from an ISO timestamp string. */
export function formatHourClock(iso: string): string {
  const m = iso.match(/[T ](\d{2}:\d{2})/)
  return m ? m[1] : iso.slice(11, 16)
}

/** Compute X coordinate proportional to real timestamp (falls back to index if timestamps fail). */
export function computeTimeAlignedX(
  points: ValidHourlyPoint[],
  padX: number,
  width: number
): (idx: number) => number {
  if (points.length <= 1) return () => width / 2

  const times = points.map((p) => Date.parse(p.time))
  const allValid = times.every((t) => Number.isFinite(t))
  const minT = allValid ? times[0] : 0
  const maxT = allValid ? times[times.length - 1] : points.length - 1
  const spanT = maxT - minT

  if (!allValid || spanT <= 0) {
    return (idx: number) =>
      padX + (idx / (points.length - 1)) * (width - padX * 2)
  }

  return (idx: number) =>
    padX + ((times[idx] - minT) / spanT) * (width - padX * 2)
}

/**
 * Select strictly chronological, non-overlapping X-axis ticks aligned directly
 * with each point's exact X coordinate on the SVG chart.
 */
export function buildHourlyCurveTicks(params: {
  points: ValidHourlyPoint[]
  nowIdx: number
  toX: (idx: number) => number
  width: number
  padX: number
  minGapPx?: number
}): HourlyChartTick[] {
  const { points, nowIdx, toX, width, padX, minGapPx = 74 } = params
  if (points.length < 2) return []

  const lastIdx = points.length - 1
  const nowX = toX(nowIdx)
  const ticks: HourlyChartTick[] = []

  const getAnchor = (x: number): 'start' | 'middle' | 'end' => {
    if (x <= padX + 26) return 'start'
    if (x >= width - padX - 26) return 'end'
    return 'middle'
  }

  // Always include the "now" anchor tick first as the primary reference
  ticks.push({
    index: nowIdx,
    x: nowX,
    label: `ตอนนี้ (${formatHourClock(points[nowIdx].time)})`,
    isNow: true,
    anchor: getAnchor(nowX),
  })

  const tryAdd = (idx: number, minGap = minGapPx) => {
    if (idx < 0 || idx > lastIdx) return
    const x = toX(idx)
    if (ticks.some((t) => Math.abs(t.x - x) < minGap)) return
    ticks.push({
      index: idx,
      x,
      label: formatHourClock(points[idx].time),
      isNow: false,
      anchor: getAnchor(x),
    })
  }

  // Add start and forecast-end endpoints if well separated from "now"
  tryAdd(0, 68)
  if (lastIdx > nowIdx) {
    tryAdd(lastIdx, 68)
  }

  // Fill evenly across the historical span by real timestamp
  const times = points.map((p) => Date.parse(p.time))
  const hasTimes = times.every((t) => Number.isFinite(t))
  if (nowIdx >= 4) {
    for (const frac of [0.33, 0.66]) {
      let bestIdx = Math.round(nowIdx * frac)
      if (hasTimes) {
        const targetT = times[0] + (times[nowIdx] - times[0]) * frac
        let bestDist = Infinity
        for (let i = 1; i < nowIdx; i++) {
          const d = Math.abs(times[i] - targetT)
          if (d < bestDist) {
            bestDist = d
            bestIdx = i
          }
        }
      }
      tryAdd(bestIdx, minGapPx)
    }
  }

  ticks.sort((a, b) => a.index - b.index)
  return ticks
}
