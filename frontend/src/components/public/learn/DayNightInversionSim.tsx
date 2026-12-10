import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Info, Moon, Pause, Play, Sun, Sunrise } from 'lucide-react'

const LOGICAL_W = 540
const LOGICAL_H = 340
const GROUND_Y = 262
const FONT_SANS = "'Noto Sans Thai', 'Inter', system-ui, -apple-system, sans-serif"

function formatHourLabel(hour: number): string {
  const h = Math.floor(hour) % 24
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`
}

/**
 * Returns 0..1 mixing-layer openness:
 * 0 = tightest pre-dawn/night inversion (04:00-06:30),
 * 1 = peak afternoon convection (13:00-15:00).
 */
function computeMixingOpenness(hour: number): number {
  const rad = ((hour - 14) / 24) * Math.PI * 2
  const base = (Math.cos(rad) + 1) / 2
  return Math.pow(base, 1.25)
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t))
  const r = Math.round(a[0] + (b[0] - a[0]) * clamped)
  const g = Math.round(a[1] + (b[1] - a[1]) * clamped)
  const bl = Math.round(a[2] + (b[2] - a[2]) * clamped)
  return `rgb(${r}, ${g}, ${bl})`
}

function getSkyColors(hour: number): {
  top: string
  bottom: string
  horizonGlow: number
  isDarkSky: boolean
  starAlpha: number
  nightFactor: number
  cloudRgb: [number, number, number]
} {
  const nightTop: [number, number, number] = [9, 17, 36]
  const nightBot: [number, number, number] = [24, 37, 60]
  const dawnTop: [number, number, number] = [55, 48, 128]
  const dawnBot: [number, number, number] = [244, 114, 62]
  const dayTop: [number, number, number] = [2, 132, 199]
  const dayBot: [number, number, number] = [186, 230, 253]

  if (hour >= 5 && hour < 7.5) {
    const t = (hour - 5) / 2.5
    return {
      top: lerpColor(nightTop, dawnTop, t),
      bottom: lerpColor(nightBot, dawnBot, t),
      horizonGlow: Math.sin(t * Math.PI) * 0.65,
      isDarkSky: t < 0.72,
      starAlpha: Math.max(0, (1 - t) * 0.78),
      nightFactor: 1 - t * 0.65,
      cloudRgb: [
        Math.round(90 + t * 165),
        Math.round(102 + t * 112),
        Math.round(138 + t * 52),
      ],
    }
  }
  if (hour >= 7.5 && hour < 10) {
    const t = (hour - 7.5) / 2.5
    return {
      top: lerpColor(dawnTop, dayTop, t),
      bottom: lerpColor(dawnBot, dayBot, t),
      horizonGlow: Math.max(0, (1 - t) * 0.35),
      isDarkSky: false,
      starAlpha: 0,
      nightFactor: Math.max(0, (1 - t) * 0.35),
      cloudRgb: [255, Math.round(214 + t * 41), Math.round(190 + t * 65)],
    }
  }
  if (hour >= 10 && hour < 16.5) {
    return {
      top: `rgb(${dayTop.join(',')})`,
      bottom: `rgb(${dayBot.join(',')})`,
      horizonGlow: 0,
      isDarkSky: false,
      starAlpha: 0,
      nightFactor: 0,
      cloudRgb: [255, 255, 255],
    }
  }
  if (hour >= 16.5 && hour < 19) {
    const t = (hour - 16.5) / 2.5
    return {
      top: lerpColor(dayTop, dawnTop, t),
      bottom: lerpColor(dayBot, dawnBot, t),
      horizonGlow: Math.sin(t * Math.PI) * 0.72,
      isDarkSky: t > 0.62,
      starAlpha: Math.max(0, (t - 0.52) * 0.8),
      nightFactor: t * 0.65,
      cloudRgb: [255, Math.round(255 - t * 75), Math.round(255 - t * 105)],
    }
  }
  if (hour >= 19 && hour < 21) {
    const t = (hour - 19) / 2
    return {
      top: lerpColor(dawnTop, nightTop, t),
      bottom: lerpColor(dawnBot, nightBot, t),
      horizonGlow: Math.max(0, (1 - t) * 0.25),
      isDarkSky: true,
      starAlpha: 0.25 + t * 0.55,
      nightFactor: 0.65 + t * 0.35,
      cloudRgb: [
        Math.round(180 - t * 125),
        Math.round(130 - t * 72),
        Math.round(150 - t * 60),
      ],
    }
  }
  return {
    top: `rgb(${nightTop.join(',')})`,
    bottom: `rgb(${nightBot.join(',')})`,
    horizonGlow: 0,
    isDarkSky: true,
    starAlpha: 0.82,
    nightFactor: 1,
    cloudRgb: [55, 68, 96],
  }
}

interface DustSpeck {
  x: number
  yRatio: number // 0 (lid) .. 1 (ground)
  vx: number
  vy: number
  r: number
  seed: number
}

interface ChimneyWisp {
  x: number
  y: number
  age: number
  maxAge: number
  r: number
  seed: number
}

const STARS = [
  { x: 84, y: 32, r: 1.3 },
  { x: 122, y: 54, r: 0.9 },
  { x: 168, y: 24, r: 1.1 },
  { x: 214, y: 46, r: 0.8 },
  { x: 256, y: 28, r: 1.4 },
  { x: 298, y: 52, r: 1.0 },
  { x: 342, y: 26, r: 1.2 },
  { x: 388, y: 44, r: 0.9 },
  { x: 428, y: 22, r: 1.3 },
  { x: 468, y: 50, r: 1.0 },
  { x: 498, y: 30, r: 1.1 },
  { x: 146, y: 74, r: 0.8 },
  { x: 374, y: 72, r: 0.9 },
  { x: 454, y: 76, r: 0.8 },
]

const HOUSES = [
  { x: 96, w: 34, h: 24, roof: '#0284c7', isTwoStory: false },
  { x: 140, w: 50, h: 32, roof: '#0369a1', isTwoStory: true },
  { x: 318, w: 36, h: 24, roof: '#0ea5e9', isTwoStory: false },
  { x: 364, w: 42, h: 28, roof: '#0369a1', isTwoStory: false },
]

function drawOrganicTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  nightFactor: number
) {
  ctx.save()
  ctx.translate(x, groundY)
  ctx.strokeStyle = nightFactor > 0.5 ? '#3e2723' : '#6b4226'
  ctx.lineWidth = 4 * scale
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, -22 * scale)
  ctx.moveTo(0, -13 * scale)
  ctx.lineTo(-6 * scale, -20 * scale)
  ctx.moveTo(0, -14 * scale)
  ctx.lineTo(6 * scale, -21 * scale)
  ctx.stroke()

  const darkGreen = lerpColor([21, 128, 61], [15, 52, 40], nightFactor)
  const lightGreen = lerpColor([34, 197, 94], [22, 82, 58], nightFactor)
  ctx.fillStyle = darkGreen
  ctx.beginPath()
  ctx.arc(-7 * scale, -24 * scale, 9.5 * scale, 0, Math.PI * 2)
  ctx.arc(7 * scale, -24 * scale, 9 * scale, 0, Math.PI * 2)
  ctx.arc(0, -31 * scale, 11.5 * scale, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = lightGreen
  ctx.globalAlpha = 0.65
  ctx.beginPath()
  ctx.arc(-2.5 * scale, -33 * scale, 7.5 * scale, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function DayNightInversionSim() {
  const [hour, setHour] = useState<number>(23)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const liveHourRef = useRef<number>(23)
  const isPlayingRef = useRef<boolean>(false)
  const lastSyncedHalfHourRef = useRef<number>(Math.floor(23 * 2))
  const redrawStaticRef = useRef<(() => void) | null>(null)

  isPlayingRef.current = isPlaying

  const mixingOpenness = useMemo(() => computeMixingOpenness(hour), [hour])
  const isInversionActive = mixingOpenness < 0.45

  const mixingHeightMeters = useMemo(
    () => Math.round(180 + mixingOpenness * 1020),
    [mixingOpenness]
  )

  const simulatedPm25 = useMemo(() => {
    const val = 21 + (1 - mixingOpenness) * 47
    return Math.round(val)
  }, [mixingOpenness])

  const isDaytimeSun = hour >= 6 && hour <= 18
  const topTempC = Math.round(18 + mixingOpenness * 5)
  const midTempC = isInversionActive
    ? Math.round(25 - mixingOpenness * 1)
    : Math.round(25 + mixingOpenness * 3)
  const groundTempC = Math.round(19 + mixingOpenness * 15)

  const tempBarPct = (t: number) => Math.max(16, Math.min(96, Math.round(((t - 14) / 22) * 100)))

  const applyManualHour = (nextHour: number) => {
    setIsPlaying(false)
    isPlayingRef.current = false
    liveHourRef.current = nextHour
    lastSyncedHalfHourRef.current = Math.floor(nextHour * 2)
    setHour(nextHour)
    redrawStaticRef.current?.()
  }

  // Single unified 60fps Canvas loop (zero SVG DOM mutations per frame)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 2.5))
    canvas.width = LOGICAL_W * dpr
    canvas.height = LOGICAL_H * dpr

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const specks: DustSpeck[] = Array.from({ length: 46 }, (_, i) => ({
      x: 68 + ((i * 47) % 440),
      yRatio: (i * 0.173) % 1,
      vx: (((i % 5) - 2) * 14) || 9,
      vy: (((i % 4) - 1.5) * 0.45) || 0.25,
      r: 2.1 + (i % 3) * 0.65,
      seed: i * 1.37,
    }))

    const wisps: ChimneyWisp[] = Array.from({ length: 24 }, (_, i) => ({
      x: 248 + (i % 3) * 2,
      y: GROUND_Y - 12 - (i / 24) * 90,
      age: (i / 24) * 95,
      maxAge: 95 + (i % 4) * 12,
      r: 5 + (i % 3) * 1.8,
      seed: i * 0.9,
    }))

    const clouds = [
      { x: 112, y: 66, scale: 0.92, speed: 5.5 },
      { x: 298, y: 48, scale: 1.08, speed: 4.2 },
      { x: 454, y: 74, scale: 0.78, speed: 6.2 },
    ]

    const drawScene = (dt: number, nowSec: number, advanceMotion: boolean) => {
      if (advanceMotion && isPlayingRef.current) {
        liveHourRef.current = (liveHourRef.current + dt * 2.0) % 24
        const slot = Math.floor(liveHourRef.current * 2)
        if (slot !== lastSyncedHalfHourRef.current) {
          lastSyncedHalfHourRef.current = slot
          setHour(slot / 2)
        }
      }

      const h = liveHourRef.current
      const curMix = computeMixingOpenness(h)
      const curInversion = curMix < 0.45
      const curLidY = 204 - curMix * 148 // 204 (tight ~180m) .. 56 (high 1,200m)
      const curHeightM = Math.round(180 + curMix * 1020)
      const sky = getSkyColors(h)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)

      // 1. Sky Vertical Gradient + Dawn/Dusk Horizon Warmth
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
      skyGrad.addColorStop(0, sky.top)
      skyGrad.addColorStop(1, sky.bottom)
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, LOGICAL_W, GROUND_Y)

      if (sky.horizonGlow > 0.02) {
        const horizGrad = ctx.createRadialGradient(270, GROUND_Y, 10, 270, GROUND_Y, 260)
        horizGrad.addColorStop(0, `rgba(251, 146, 60, ${(sky.horizonGlow * 0.48).toFixed(2)})`)
        horizGrad.addColorStop(1, 'rgba(251, 146, 60, 0)')
        ctx.fillStyle = horizGrad
        ctx.fillRect(0, 120, LOGICAL_W, GROUND_Y - 120)
      }

      // 2. Twinkling Stars at Night
      if (sky.starAlpha > 0.02) {
        ctx.save()
        ctx.fillStyle = '#f8fafc'
        for (let i = 0; i < STARS.length; i++) {
          const st = STARS[i]
          const twinkle = advanceMotion ? 0.72 + Math.sin(nowSec * 2.2 + i * 1.3) * 0.28 : 1
          ctx.globalAlpha = sky.starAlpha * twinkle
          ctx.beginPath()
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      // 3. Sun or True Crescent Moon along smooth celestial arc
      const sunVisible = h >= 6 && h <= 18
      const arcProgress = sunVisible
        ? (h - 6) / 12
        : h > 18
          ? (h - 18) / 12
          : (h + 6) / 12
      const bodyX = 96 + arcProgress * 372
      const bodyY = 132 - Math.sin(arcProgress * Math.PI) * 92

      if (sunVisible) {
        ctx.save()
        const corona = ctx.createRadialGradient(bodyX, bodyY, 8, bodyX, bodyY, 36)
        corona.addColorStop(0, 'rgba(254, 240, 138, 0.75)')
        corona.addColorStop(0.5, 'rgba(251, 191, 36, 0.28)')
        corona.addColorStop(1, 'rgba(251, 191, 36, 0)')
        ctx.fillStyle = corona
        ctx.beginPath()
        ctx.arc(bodyX, bodyY, 36, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#fde047'
        ctx.beginPath()
        ctx.arc(bodyX, bodyY, 13.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else {
        ctx.save()
        const moonHalo = ctx.createRadialGradient(bodyX, bodyY, 6, bodyX, bodyY, 28)
        moonHalo.addColorStop(0, 'rgba(254, 249, 195, 0.32)')
        moonHalo.addColorStop(1, 'rgba(254, 249, 195, 0)')
        ctx.fillStyle = moonHalo
        ctx.beginPath()
        ctx.arc(bodyX, bodyY, 28, 0, Math.PI * 2)
        ctx.fill()

        // True geometric crescent moon (no sky-color patch mismatch)
        ctx.fillStyle = '#fef08a'
        ctx.beginPath()
        ctx.arc(bodyX, bodyY, 12.5, 0.35 * Math.PI, 1.65 * Math.PI, false)
        ctx.bezierCurveTo(
          bodyX + 1.5,
          bodyY - 9,
          bodyX + 1.5,
          bodyY + 9,
          bodyX + 12.5 * Math.cos(0.35 * Math.PI),
          bodyY + 12.5 * Math.sin(0.35 * Math.PI)
        )
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // 4. Soft Drifting Clouds
      for (const cl of clouds) {
        if (advanceMotion) {
          cl.x += cl.speed * dt
          if (cl.x - 45 > LOGICAL_W) cl.x = -45
        }
        ctx.save()
        ctx.translate(cl.x, cl.y)
        ctx.scale(cl.scale, cl.scale)
        ctx.globalAlpha = 0.72 - sky.nightFactor * 0.42
        ctx.fillStyle = `rgb(${sky.cloudRgb.join(',')})`
        ctx.beginPath()
        ctx.arc(-16, 4, 10, 0, Math.PI * 2)
        ctx.arc(-3, -2, 14, 0, Math.PI * 2)
        ctx.arc(13, 1, 11, 0, Math.PI * 2)
        ctx.arc(24, 5, 7.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // 5. Distant Hills & Treeline Silhouette (Atmospheric Perspective)
      ctx.save()
      ctx.fillStyle = lerpColor([20, 124, 108], [15, 29, 52], sky.nightFactor)
      ctx.globalAlpha = 0.42 + sky.nightFactor * 0.28
      ctx.beginPath()
      ctx.moveTo(0, 232)
      ctx.quadraticCurveTo(96, 198, 210, 218)
      ctx.quadraticCurveTo(324, 236, 424, 200)
      ctx.quadraticCurveTo(490, 184, LOGICAL_W, 214)
      ctx.lineTo(LOGICAL_W, GROUND_Y)
      ctx.lineTo(0, GROUND_Y)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = lerpColor([21, 128, 61], [12, 38, 34], sky.nightFactor)
      ctx.globalAlpha = 0.72
      ctx.beginPath()
      ctx.moveTo(0, 246)
      ctx.quadraticCurveTo(140, 234, 285, 246)
      ctx.quadraticCurveTo(420, 236, LOGICAL_W, 244)
      ctx.lineTo(LOGICAL_W, GROUND_Y)
      ctx.lineTo(0, GROUND_Y)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // 6. Trapped Smog / Cold Pool below curLidY when Inversion Active
      const boxTop = curLidY + 4
      const boxBot = GROUND_Y - 4
      const boxHeight = Math.max(24, boxBot - boxTop)

      if (curMix < 0.65) {
        const smogStrength = Math.max(0, Math.min(1, (0.65 - curMix) / 0.65))
        const smogGrad = ctx.createLinearGradient(0, curLidY, 0, GROUND_Y)
        smogGrad.addColorStop(0, `rgba(217, 119, 6, ${(smogStrength * 0.14).toFixed(3)})`)
        smogGrad.addColorStop(0.65, `rgba(180, 83, 9, ${(smogStrength * 0.24).toFixed(3)})`)
        smogGrad.addColorStop(1, `rgba(148, 163, 184, ${(smogStrength * 0.18).toFixed(3)})`)
        ctx.fillStyle = smogGrad
        ctx.fillRect(58, curLidY, LOGICAL_W - 72, GROUND_Y - curLidY)
      }

      // 7. Inversion Dome Band OR Open Mixing Ceiling
      ctx.save()
      if (curInversion) {
        const bandTop = Math.max(12, curLidY - 36)
        const lidGrad = ctx.createLinearGradient(0, bandTop, 0, curLidY)
        lidGrad.addColorStop(0, 'rgba(251, 146, 60, 0.04)')
        lidGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.28)')
        lidGrad.addColorStop(1, 'rgba(234, 88, 12, 0.46)')
        ctx.fillStyle = lidGrad
        ctx.fillRect(58, bandTop, LOGICAL_W - 72, curLidY - bandTop)

        // Subtle wavy warm-lid boundary line
        ctx.strokeStyle = '#fb923c'
        ctx.lineWidth = 2.2
        ctx.setLineDash([7, 4])
        ctx.beginPath()
        for (let x = 58; x <= LOGICAL_W - 14; x += 8) {
          const wy = curLidY + Math.sin(x * 0.04 + (advanceMotion ? nowSec * 1.4 : 0)) * 1.6
          if (x === 58) ctx.moveTo(x, wy)
          else ctx.lineTo(x, wy)
        }
        ctx.stroke()
        ctx.setLineDash([])

        // Gentle downward-pressing arrows showing warm lid capping upward flow
        ctx.strokeStyle = 'rgba(253, 186, 116, 0.72)'
        ctx.lineWidth = 1.4
        ctx.lineCap = 'round'
        for (const cx of [145, 295, 445]) {
          const pressShift = advanceMotion ? Math.sin(nowSec * 2.2 + cx) * 2 : 0
          const ay = curLidY - 12 + pressShift
          ctx.beginPath()
          ctx.moveTo(cx, ay - 9)
          ctx.lineTo(cx, ay + 2)
          ctx.moveTo(cx - 3.5, ay - 2)
          ctx.lineTo(cx, ay + 2)
          ctx.lineTo(cx + 3.5, ay - 2)
          ctx.stroke()
        }
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([5, 5])
        ctx.beginPath()
        ctx.moveTo(58, curLidY)
        ctx.lineTo(LOGICAL_W - 14, curLidY)
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Crisp Glass Pill Label on Ceiling
      const capText = curInversion
        ? `ชั้นอากาศอุ่นปิดทับ ("ฝาชีครอบ") • ${curHeightM} ม.`
        : `เพดานชั้นผสมอากาศเปิดสูง • ${curHeightM} ม.`
      ctx.font = `600 10.5px ${FONT_SANS}`
      const textW = ctx.measureText(capText).width
      const pillW = textW + 20
      const pillX = 294 - pillW / 2
      const pillY = Math.max(10, curLidY - 26)
      ctx.fillStyle = curInversion ? 'rgba(67, 20, 7, 0.78)' : 'rgba(15, 23, 42, 0.62)'
      ctx.strokeStyle = curInversion ? 'rgba(251, 146, 60, 0.55)' : 'rgba(255, 255, 255, 0.35)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(pillX, pillY, pillW, 20, 999)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = curInversion ? '#fed7aa' : '#f8fafc'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(capText, 294, pillY + 10.5)
      ctx.restore()

      // 8. Left Altitude Axis (0 - 1,200 m) with subtle horizontal grid ticks
      ctx.save()
      const axisColor = sky.isDarkSky ? '#cbd5e1' : '#0f172a'
      ctx.strokeStyle = axisColor
      ctx.globalAlpha = 0.42
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(58, 44)
      ctx.lineTo(58, GROUND_Y)
      ctx.stroke()

      const levels = [
        { label: '1,200 ม.', y: 56 },
        { label: '600 ม.', y: 130 },
        { label: '200 ม.', y: 202 },
        { label: '0 ม.', y: GROUND_Y },
      ]
      ctx.font = `500 9.5px ${FONT_SANS}`
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      for (const lv of levels) {
        ctx.globalAlpha = 0.9
        ctx.fillStyle = axisColor
        ctx.fillText(lv.label, 52, lv.y)
        if (lv.y < GROUND_Y) {
          ctx.globalAlpha = 0.14
          ctx.setLineDash([3, 5])
          ctx.beginPath()
          ctx.moveTo(58, lv.y)
          ctx.lineTo(LOGICAL_W - 14, lv.y)
          ctx.stroke()
          ctx.setLineDash([])
        }
      }
      ctx.restore()

      // 9. Daytime Upward Thermal Convection Plumes
      if (curMix >= 0.45) {
        const arrowAlpha = ((curMix - 0.45) / 0.55) * 0.52
        ctx.save()
        ctx.strokeStyle = `rgba(255, 255, 255, ${arrowAlpha.toFixed(2)})`
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        for (const ax of [146, 294, 446]) {
          const drift = advanceMotion ? (nowSec * 30) % 58 : 0
          for (let seg = 0; seg < 2; seg++) {
            const baseY = boxBot - 16 - ((seg * 62 + drift) % Math.max(28, boxHeight - 30))
            if (baseY - 24 < boxTop) continue
            const sway = Math.sin(baseY * 0.08 + ax) * 3
            ctx.beginPath()
            ctx.moveTo(ax, baseY)
            ctx.quadraticCurveTo(ax + sway, baseY - 12, ax, baseY - 24)
            ctx.moveTo(ax - 4, baseY - 18)
            ctx.lineTo(ax, baseY - 24)
            ctx.lineTo(ax + 4, baseY - 18)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      // 10. Ground Strata, Rural Road, Houses, Trees & Nighttime Streetlamps
      ctx.save()
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_H)
      groundGrad.addColorStop(0, lerpColor([22, 101, 52], [10, 34, 24], sky.nightFactor))
      groundGrad.addColorStop(1, lerpColor([15, 61, 34], [6, 22, 16], sky.nightFactor))
      ctx.fillStyle = groundGrad
      ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y)

      // Community road
      ctx.fillStyle = sky.isDarkSky ? '#1e293b' : '#475569'
      ctx.fillRect(0, GROUND_Y + 4, LOGICAL_W, 13)
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)'
      ctx.lineWidth = 1
      ctx.setLineDash([12, 10])
      ctx.beginPath()
      ctx.moveTo(0, GROUND_Y + 10.5)
      ctx.lineTo(LOGICAL_W, GROUND_Y + 10.5)
      ctx.stroke()
      ctx.setLineDash([])

      // Streetlamps casting warm light pools at night
      for (const lx of [214, 424]) {
        ctx.strokeStyle = sky.isDarkSky ? '#64748b' : '#475569'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.moveTo(lx, GROUND_Y + 4)
        ctx.lineTo(lx, GROUND_Y - 28)
        ctx.lineTo(lx + 6, GROUND_Y - 28)
        ctx.stroke()

        if (sky.nightFactor > 0.35) {
          const glowA = Math.min(1, (sky.nightFactor - 0.35) / 0.65)
          const coneGrad = ctx.createRadialGradient(lx + 5, GROUND_Y - 26, 2, lx + 5, GROUND_Y - 4, 28)
          coneGrad.addColorStop(0, `rgba(253, 224, 71, ${(0.65 * glowA).toFixed(2)})`)
          coneGrad.addColorStop(1, 'rgba(253, 224, 71, 0)')
          ctx.fillStyle = coneGrad
          ctx.beginPath()
          ctx.moveTo(lx + 5, GROUND_Y - 27)
          ctx.lineTo(lx - 14, GROUND_Y + 6)
          ctx.lineTo(lx + 24, GROUND_Y + 6)
          ctx.closePath()
          ctx.fill()

          ctx.fillStyle = '#fef08a'
          ctx.beginPath()
          ctx.arc(lx + 6, GROUND_Y - 27, 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Community Houses
      for (const hs of HOUSES) {
        const topY = GROUND_Y - hs.h
        ctx.fillStyle = sky.isDarkSky ? '#1e293b' : '#f8fafc'
        ctx.strokeStyle = sky.isDarkSky ? '#475569' : '#94a3b8'
        ctx.lineWidth = 1.1
        ctx.fillRect(hs.x, topY, hs.w, hs.h)
        ctx.strokeRect(hs.x, topY, hs.w, hs.h)

        ctx.fillStyle = sky.isDarkSky ? '#0c4a6e' : hs.roof
        ctx.beginPath()
        ctx.moveTo(hs.x - 4, topY + 1)
        ctx.lineTo(hs.x + hs.w / 2, topY - (hs.isTwoStory ? 13 : 11))
        ctx.lineTo(hs.x + hs.w + 4, topY + 1)
        ctx.closePath()
        ctx.fill()

        // Windows (warm lit glow at night)
        const winColor = sky.nightFactor > 0.45 ? '#fde047' : '#bae6fd'
        ctx.fillStyle = winColor
        if (hs.isTwoStory) {
          ctx.fillRect(hs.x + 7, topY + 6, 7, 7)
          ctx.fillRect(hs.x + 21, topY + 6, 7, 7)
          ctx.fillRect(hs.x + 35, topY + 6, 7, 7)
          ctx.fillRect(hs.x + 7, topY + 18, 7, 7)
          ctx.fillRect(hs.x + 35, topY + 18, 7, 7)
        } else {
          ctx.fillRect(hs.x + 6, topY + 7, 6, 6)
          ctx.fillRect(hs.x + hs.w - 13, topY + 7, 6, 6)
        }
      }

      // Organic Trees
      drawOrganicTree(ctx, 286, GROUND_Y, 0.95, sky.nightFactor)
      drawOrganicTree(ctx, 470, GROUND_Y, 1.05, sky.nightFactor)
      ctx.restore()

      // 11. Subtle Smoke Wisp Source (visibly blocked & flattened under curLidY!)
      ctx.save()
      const hearthX = 248
      ctx.fillStyle = '#451a03'
      ctx.beginPath()
      ctx.ellipse(hearthX, GROUND_Y - 1, 10, 3.5, 0, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ea580c'
      ctx.beginPath()
      ctx.arc(hearthX, GROUND_Y - 3, 2.8, 0, Math.PI * 2)
      ctx.fill()

      for (const wp of wisps) {
        if (advanceMotion) {
          wp.age += dt * 42
          if (wp.age >= wp.maxAge) {
            wp.x = hearthX + (Math.random() - 0.5) * 4
            wp.y = GROUND_Y - 6
            wp.age = 0
          } else {
            const targetY = wp.y - dt * (18 + curMix * 36)
            if (targetY <= curLidY + 8) {
              // Hits inversion ceiling and spreads sideways under the cap!
              wp.y = curLidY + 8 + Math.sin(wp.seed + nowSec * 2) * 3
              wp.x += Math.cos(wp.seed) * dt * 26
            } else {
              wp.y = targetY
              wp.x += Math.sin(nowSec * 1.8 + wp.seed) * dt * 8
            }
          }
        }
        const life = Math.min(1, wp.age / wp.maxAge)
        const alpha = Math.sin(life * Math.PI) * (curInversion ? 0.24 : 0.14)
        const rad = wp.r * (1 + life * 2.2)
        const g = ctx.createRadialGradient(wp.x, wp.y, 1, wp.x, wp.y, rad)
        g.addColorStop(0, `rgba(203, 213, 225, ${alpha.toFixed(3)})`)
        g.addColorStop(1, 'rgba(203, 213, 225, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(wp.x, wp.y, rad, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // 12. All 46 Conserved Dust Specks circulating cleanly below curLidY
      for (const s of specks) {
        if (advanceMotion) {
          s.x += s.vx * dt * (0.55 + curMix * 0.65)
          if (s.x < 64) {
            s.x = 64
            s.vx = Math.abs(s.vx)
          } else if (s.x > LOGICAL_W - 18) {
            s.x = LOGICAL_W - 18
            s.vx = -Math.abs(s.vx)
          }

          const speedScale = 0.32 + curMix * 0.28
          s.yRatio += s.vy * dt * speedScale
          if (s.yRatio < 0) {
            s.yRatio = 0
            s.vy = Math.abs(s.vy)
          } else if (s.yRatio > 1) {
            s.yRatio = 1
            s.vy = -Math.abs(s.vy)
          }
        }

        const py = boxTop + s.yRatio * boxHeight + Math.sin(nowSec * 2 + s.seed) * 1.4
        ctx.save()
        if (curInversion) {
          ctx.fillStyle = 'rgba(248, 113, 113, 0.28)'
          ctx.beginPath()
          ctx.arc(s.x, py, s.r * 2.1, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.22)'
          ctx.beginPath()
          ctx.arc(s.x, py, s.r * 1.8, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = curInversion ? '#ef4444' : '#f59e0b'
        ctx.beginPath()
        ctx.arc(s.x, py, s.r, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    redrawStaticRef.current = () => drawScene(0, 0, false)

    if (reducedMotion) {
      drawScene(0, 0, false)
      return () => {
        redrawStaticRef.current = null
      }
    }

    let rafId = 0
    let prevMs = performance.now()
    const tick = (ms: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ms - prevMs) * 0.001))
      prevMs = ms
      if (!document.hidden) {
        drawScene(dt, ms * 0.001, true)
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      redrawStaticRef.current = null
    }
  }, [])

  return (
    <div className="learn-sim-stack">
      {/* Presets + 24h Scrubber */}
      <div className="learn-control-bar">
        <div className="learn-slider-group">
          <div className="learn-slider-head">
            <label htmlFor="learn-hour-slider">
              {isDaytimeSun ? (
                <Sun size={15} className="learn-inline-icon" />
              ) : (
                <Moon size={15} className="learn-inline-icon" />
              )}
              เวลาในรอบ 24 ชั่วโมง
            </label>
            <strong className="learn-slider-readout tabular-nums">
              {formatHourLabel(hour)}
            </strong>
          </div>
          <input
            id="learn-hour-slider"
            type="range"
            min={0}
            max={23.5}
            step={0.5}
            value={hour}
            onChange={(e) => applyManualHour(Number(e.target.value))}
            className="learn-range-input"
          />
          <div className="learn-range-ticks tabular-nums">
            <span>00:00</span>
            <span>06:00 (เช้ามืด)</span>
            <span>13:00 (บ่าย)</span>
            <span>23:00 (ดึก)</span>
          </div>
        </div>

        <div className="learn-preset-group" aria-label="ควบคุมเวลาและช่วงเวลาตัวอย่าง">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                setIsPlaying(false)
                return
              }
              setIsPlaying((p) => !p)
            }}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? 'หยุด' : 'เล่นวัฏจักร 24 ชม.'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${hour >= 11 && hour <= 16 ? 'btn-primary' : ''}`}
            onClick={() => applyManualHour(13)}
          >
            <Sun size={14} />
            กลางวัน (13:00)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${hour >= 21 || hour <= 2 ? 'btn-primary' : ''}`}
            onClick={() => applyManualHour(23)}
          >
            <Moon size={14} />
            กลางคืน (23:00)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${hour >= 4.5 && hour <= 7 ? 'btn-primary' : ''}`}
            onClick={() => applyManualHour(6)}
          >
            <Sunrise size={14} />
            เช้ามืด (06:00)
          </button>
        </div>
      </div>

      <div className="learn-sim-grid">
        <div className="learn-canvas-card" aria-label="แอนิเมชันจำลองชั้นบรรยากาศกลางวันและกลางคืน">
          <div className="learn-canvas-head">
            <span className={`learn-pill ${isInversionActive ? 'learn-pill-danger' : 'learn-pill-success'}`}>
              {isInversionActive ? <Moon size={14} /> : <Sun size={14} />}
              {isInversionActive
                ? 'Temperature Inversion (ฝาชีอากาศอุ่นกดทับ)'
                : 'Convection Active (ชั้นผสมอากาศเปิดกว้าง)'}
            </span>
          </div>

          <div className="learn-stage-frame" style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}>
            <canvas
              ref={canvasRef}
              className="learn-svg-stage"
              role="img"
              aria-label={`ภาพจำลองบรรยากาศเวลา ${formatHourLabel(hour)} ความสูงชั้นผสมอากาศ ${mixingHeightMeters} เมตร`}
            />

            <div className="learn-stage-hud">
              <span className="learn-hud-chip">
                อนุภาคฝุ่นเท่าเดิม (46 จุด) →{' '}
                <strong className="tabular-nums">PM2.5 {simulatedPm25} µg/m³</strong>
              </span>
              <span className="learn-hud-chip">
                ความสูงกักฝุ่น: <strong className="tabular-nums">{mixingHeightMeters} ม.</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="learn-explain-card">
          <h3 className="learn-explain-title">
            {isInversionActive
              ? 'ทำไมกลางคืนค่าฝุ่นมักสูงกว่ากลางวัน ทั้งที่รถน้อยลง?'
              : 'ทำไมช่วงบ่ายท้องฟ้ามักดูโปร่งและค่าฝุ่นลดลง?'}
          </h3>
          <p className="learn-explain-body">
            <Info size={15} className="learn-inline-icon" />
            {isInversionActive
              ? 'หลังพระอาทิตย์ตก พื้นดินคายความร้อนเร็ว ทำให้อากาศเย็นและหนักจมอยู่ติดพื้นดิน โดยมีชั้นอากาศอุ่นกว่าปิดทับด้านบน (อุณหภูมิผกผัน / Inversion) ประกอบกับลมมักสงบ ฝุ่นที่มีอยู่เท่าเดิมจึงถูกบีบอัดให้อยู่ในความสูงระดับคนหายใจ'
              : 'แสงแดดอุ่นพื้นดินให้ร้อนขึ้น อากาศใกล้พื้นจึงลอยตัวขึ้นสู่ที่สูงอย่างต่อเนื่อง (Convection) พาฝุ่นละอองกระจายขึ้นไปในชั้นบรรยากาศที่กว้างกว่าเดิมหลายเท่า'}
          </p>

          <div className="learn-temp-card">
            <div className="learn-temp-card-head">
              <strong>อุณหภูมิแต่ละชั้นความสูง</strong>
              <span className="subtle-meta tabular-nums">
                {isInversionActive ? 'อากาศผกผัน (ชั้นกลางอุ่นกว่าพื้น)' : 'ปกติ (พื้นร้อนสุด ลอยขึ้นบน)'}
              </span>
            </div>

            <div className="learn-temp-layers" aria-label="เปรียบเทียบอุณหภูมิ 3 ชั้นความสูงจากบนลงล่าง">
              <div className="learn-temp-row">
                <div className="learn-temp-row-top">
                  <span className="learn-temp-alt tabular-nums">ชั้นบน (1,200 ม.)</span>
                  <strong className="learn-temp-deg learn-deg-cool tabular-nums">{topTempC}°C</strong>
                </div>
                <div className="learn-temp-bar-track" aria-hidden="true">
                  <div
                    className="learn-temp-bar-fill learn-bar-cool"
                    style={{ width: `${tempBarPct(topTempC)}%` }}
                  />
                </div>
                <span className="learn-temp-role">อากาศเย็นด้านบน</span>
              </div>

              <div className={`learn-temp-row ${isInversionActive ? 'learn-temp-row-inversion' : ''}`}>
                <div className="learn-temp-row-top">
                  <span className="learn-temp-alt tabular-nums">
                    ชั้นกลาง ({isInversionActive ? `${mixingHeightMeters} ม.` : '~600 ม.'})
                  </span>
                  <strong
                    className={`learn-temp-deg tabular-nums ${isInversionActive ? 'learn-deg-warm' : 'learn-deg-mid'}`}
                  >
                    {midTempC}°C
                  </strong>
                </div>
                <div className="learn-temp-bar-track" aria-hidden="true">
                  <div
                    className={`learn-temp-bar-fill ${isInversionActive ? 'learn-bar-warm' : 'learn-bar-mid'}`}
                    style={{ width: `${tempBarPct(midTempC)}%` }}
                  />
                </div>
                <span className="learn-temp-role">
                  {isInversionActive
                    ? 'อุ่นกว่าพื้น — ปิดกั้นเหมือนฝาชี'
                    : 'อุ่นน้อยกว่าพื้น — ลอยผ่านได้'}
                </span>
              </div>

              <div className={`learn-temp-row ${!isInversionActive ? 'learn-temp-row-convect' : ''}`}>
                <div className="learn-temp-row-top">
                  <span className="learn-temp-alt tabular-nums">ระดับพื้นดิน (0 ม.)</span>
                  <strong
                    className={`learn-temp-deg tabular-nums ${isInversionActive ? 'learn-deg-cool' : 'learn-deg-hot'}`}
                  >
                    {groundTempC}°C
                  </strong>
                </div>
                <div className="learn-temp-bar-track" aria-hidden="true">
                  <div
                    className={`learn-temp-bar-fill ${isInversionActive ? 'learn-bar-cool' : 'learn-bar-hot'}`}
                    style={{ width: `${tempBarPct(groundTempC)}%` }}
                  />
                </div>
                <span className="learn-temp-role">
                  {isInversionActive
                    ? 'เย็นกว่าชั้นกลาง — จมอยู่กับที่'
                    : 'ร้อนสุด — ลอยตัวขึ้นฟ้า'}
                </span>
              </div>
            </div>

            <p className="learn-temp-takeaway tabular-nums">
              {isInversionActive
                ? `อากาศใกล้พื้น (${groundTempC}°C) เย็นและหนักกว่าชั้นกลาง (${midTempC}°C) จึงลอยทะลุขึ้นไปไม่ได้`
                : `อากาศใกล้พื้น (${groundTempC}°C) ร้อนกว่าด้านบน (${midTempC}°C → ${topTempC}°C) จึงลอยตัวพาฝุ่นกระจายขึ้นฟ้าได้`}
            </p>
          </div>

          <div className="learn-list-block learn-list-action">
            <h4>วิธีปรับตัวตามช่วงเวลา</h4>
            <ul>
              <li>
                <CheckCircle2 size={14} className="learn-check-icon" />
                <span>
                  <strong>ช่วงเช้ามืด (05:00–08:00 น.):</strong> ฝุ่นมักสะสมสูงสุดของวัน ควรเช็กค่าฝุ่นก่อนออกไปวิ่งหรือเดินกลางแจ้ง
                </span>
              </li>
              <li>
                <CheckCircle2 size={14} className="learn-check-icon" />
                <span>
                  <strong>ช่วงบ่าย (12:00–16:00 น.):</strong> เป็นช่วงที่อากาศถ่ายเทดีที่สุดของวัน เหมาะแก่การเปิดระบายอากาศในบ้าน (หากค่าฝุ่นอยู่เกณฑ์ดี)
                </span>
              </li>
              <li>
                <CheckCircle2 size={14} className="learn-check-icon" />
                <span>
                  <strong>กลางคืน:</strong> ปิดหน้าต่างให้สนิทก่อนค่ำหากค่าฝุ่นเกิน 37.5 µg/m³ เพื่อกันฝุ่นสะสมไหลเข้าห้องนอน
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
