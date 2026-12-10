import { useEffect, useMemo, useRef, useState } from 'react'
import { Compass, Info, Wind } from 'lucide-react'

interface WindDispersionSimulatorProps {
  liveWindKmh?: number | null
}

interface WindBand {
  key: 'calm' | 'moderate' | 'strong'
  label: string
  tone: 'danger' | 'warning' | 'success'
  headline: string
  detail: string
  watchOut: string
  dispersionLabel: string
}

const LOGICAL_W = 540
const LOGICAL_H = 340
const GROUND_Y = 252
const FONT_SANS = "'Noto Sans Thai', 'Inter', system-ui, -apple-system, sans-serif"

function classifyWind(speed: number): WindBand {
  if (speed < 5) {
    return {
      key: 'calm',
      label: 'ลมสงบ / อ่อนมาก (< 5 km/h)',
      tone: 'danger',
      headline: 'อากาศนิ่ง ฝุ่นสะสมตัวหนาแน่นอยู่กับที่',
      detail:
        'เมื่อความเร็วลมต่ำกว่า 5 กม./ชม. อากาศแทบไม่หมุนเวียน ควันจากการเผาและไอเสียรถจะลอยค้างเป็นโดมอยู่เหนือชุมชน ทำให้ค่า PM2.5 พุ่งสูงต่อเนื่องแม้แหล่งกำเนิดจะเท่าเดิม',
      watchOut: 'มักเกิดช่วงกลางคืนถึงเช้ามืด หรือวันอากาศปิด ควรติดตามค่าฝุ่นรายชั่วโมงใกล้ชิด',
      dispersionLabel: 'ระบายช้ามาก (สะสมตัว)',
    }
  }
  if (speed <= 15) {
    return {
      key: 'moderate',
      label: 'ลมอ่อน–ปานกลาง (5–15 km/h)',
      tone: 'warning',
      headline: 'ฝุ่นเริ่มเคลื่อนที่ — ต้องดู "ทิศทางลม" ประกอบ',
      detail:
        'ลมระดับนี้ช่วยเจือจางฝุ่นในจุดที่เกิดได้ดีขึ้น แต่ขณะเดียวกันก็สามารถพัดพากลุ่มควันจากจุดความร้อน (Hotspot) นอกอำเภอหรือจังหวัดข้างเคียงเข้ามาสะสมในพื้นที่ปลายลมได้',
      watchOut: 'ดูลูกศรทิศทางลมบนแผนที่ หากอยู่ด้านท้ายลมของจุดเผา ค่าฝุ่นอาจขึ้นชั่วคราว',
      dispersionLabel: 'พัดพากลุ่มควันตามทิศลม',
    }
  }
  return {
    key: 'strong',
    label: 'ลมค่อนข้างแรง–แรง (> 15 km/h)',
    tone: 'success',
    headline: 'พัดระบายและเจือจาง PM2.5 ได้รวดเร็ว',
    detail:
      'กระแสลมแรงเกิน 15 กม./ชม. ช่วยพัดพาและกระจายกลุ่มฝุ่นละเอียด PM2.5 ออกจากพื้นที่ได้อย่างมีประสิทธิภาพ ทำให้ท้องฟ้าโปร่งขึ้นในเวลาไม่กี่ชั่วโมง',
    watchOut:
      'ข้อควรระวัง: หากพื้นดินแห้งแล้งจัดหรือใกล้เขตก่อสร้าง ลมแรงอาจพัดฝุ่นดินหยาบ (PM10) ให้ฟุ้งขึ้นชั่วคราว',
    dispersionLabel: 'พัดระบายรวดเร็ว',
  }
}

interface PlumeParticle {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  maxAge: number
  radius: number
  seed: number
}

interface PmSpeck {
  x: number
  y: number
  age: number
  maxAge: number
  r: number
  seed: number
}

interface SoilDustParticle {
  x: number
  y: number
  age: number
  maxAge: number
  radius: number
  len: number
}

interface WindRibbon {
  x: number
  y: number
  len: number
  amp: number
  phase: number
  speedMul: number
}

interface CloudItem {
  x: number
  y: number
  scale: number
  speedMul: number
}

function drawLeafyTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  scale: number,
  swayRad: number
) {
  ctx.save()
  ctx.translate(baseX, baseY)
  ctx.transform(1, 0, Math.tan(swayRad), 1, 0, 0)

  // Trunk & branches
  ctx.strokeStyle = '#6b4226'
  ctx.lineWidth = 4.2 * scale
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(0, -24 * scale)
  ctx.moveTo(0, -14 * scale)
  ctx.lineTo(-7 * scale, -22 * scale)
  ctx.moveTo(0, -16 * scale)
  ctx.lineTo(7 * scale, -23 * scale)
  ctx.stroke()

  // Shaded lower canopy
  ctx.fillStyle = '#15803d'
  ctx.beginPath()
  ctx.arc(-8 * scale, -26 * scale, 10 * scale, 0, Math.PI * 2)
  ctx.arc(8 * scale, -26 * scale, 9.5 * scale, 0, Math.PI * 2)
  ctx.arc(0, -33 * scale, 12.5 * scale, 0, Math.PI * 2)
  ctx.fill()

  // Sunlit upper canopy highlight
  ctx.fillStyle = '#22c55e'
  ctx.globalAlpha = 0.65
  ctx.beginPath()
  ctx.arc(-3 * scale, -35 * scale, 8 * scale, 0, Math.PI * 2)
  ctx.arc(5 * scale, -30 * scale, 6.5 * scale, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(-18, 4, 11, 0, Math.PI * 2)
  ctx.arc(-4, -2, 15, 0, Math.PI * 2)
  ctx.arc(14, 1, 12, 0, Math.PI * 2)
  ctx.arc(26, 6, 8, 0, Math.PI * 2)
  ctx.fill()

  // Subtle base shadow
  ctx.fillStyle = 'rgba(148, 163, 184, 0.22)'
  ctx.beginPath()
  ctx.roundRect(-24, 5, 54, 7, 4)
  ctx.fill()
  ctx.restore()
}

function drawHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  roofColor: string,
  wallColor: string,
  hasSecondFloor = false
) {
  const topY = groundY - h
  ctx.save()

  // Ground contact shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)'
  ctx.beginPath()
  ctx.ellipse(x + w / 2, groundY + 1, w * 0.56, 3.2, 0, 0, Math.PI * 2)
  ctx.fill()

  // Wall body
  ctx.fillStyle = wallColor
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 1.1
  ctx.fillRect(x, topY, w, h)
  ctx.strokeRect(x, topY, w, h)

  // Eave shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.08)'
  ctx.fillRect(x, topY, w, 3.5)

  // Pitched roof with overhang
  ctx.fillStyle = roofColor
  ctx.beginPath()
  ctx.moveTo(x - 5, topY + 1)
  ctx.lineTo(x + w / 2, topY - (hasSecondFloor ? 14 : 12))
  ctx.lineTo(x + w + 5, topY + 1)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)'
  ctx.lineWidth = 1
  ctx.stroke()

  // Windows & door
  ctx.fillStyle = '#bae6fd'
  ctx.strokeStyle = '#64748b'
  ctx.lineWidth = 0.8
  if (hasSecondFloor) {
    const winW = 7
    const winH = 7
    for (const wx of [x + 6, x + w / 2 - 3.5, x + w - 13]) {
      ctx.fillRect(wx, topY + 6, winW, winH)
      ctx.strokeRect(wx, topY + 6, winW, winH)
    }
    ctx.fillRect(x + 6, topY + 19, winW, winH)
    ctx.strokeRect(x + 6, topY + 19, winW, winH)
    ctx.fillRect(x + w - 13, topY + 19, winW, winH)
    ctx.strokeRect(x + w - 13, topY + 19, winW, winH)
    // Entrance door
    ctx.fillStyle = '#0369a1'
    ctx.fillRect(x + w / 2 - 5, groundY - 14, 10, 14)
  } else {
    ctx.fillRect(x + 5, topY + 6, 6, 6)
    ctx.strokeRect(x + 5, topY + 6, 6, 6)
    ctx.fillStyle = '#92400e'
    ctx.fillRect(x + w - 12, groundY - 12, 7, 12)
  }

  ctx.restore()
}

export function WindDispersionSimulator({
  liveWindKmh = null,
}: WindDispersionSimulatorProps) {
  const [windSpeed, setWindSpeed] = useState<number>(() =>
    typeof liveWindKmh === 'number' && Number.isFinite(liveWindKmh)
      ? Math.min(25, Math.max(0, Math.round(liveWindKmh)))
      : 3
  )

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const windSpeedRef = useRef<number>(windSpeed)
  windSpeedRef.current = windSpeed
  const redrawStaticRef = useRef<(() => void) | null>(null)

  const band = useMemo(() => classifyWind(windSpeed), [windSpeed])

  // Simulated ground-level PM2.5 concentration inversely linked to wind speed
  const simulatedPm25 = useMemo(() => {
    const val = 15 + 68 * Math.exp(-windSpeed / 7.2)
    return Math.round(val)
  }, [windSpeed])

  const setWind = (next: number) => {
    setWindSpeed(next)
    windSpeedRef.current = next
    redrawStaticRef.current?.()
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 2.5))
    canvas.width = LOGICAL_W * dpr
    canvas.height = LOGICAL_H * dpr

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const BURN_X = 72
    const BURN_Y = GROUND_Y - 6

    const spawnPlume = (initialAge = 0): PlumeParticle => ({
      x: BURN_X + (Math.random() - 0.5) * 10,
      y: BURN_Y - 4 + (Math.random() - 0.5) * 4,
      vx: 0,
      vy: -(0.55 + Math.random() * 0.4),
      age: initialAge,
      maxAge: 110 + Math.random() * 60,
      radius: 8 + Math.random() * 7,
      seed: Math.random() * Math.PI * 2,
    })

    const plume: PlumeParticle[] = Array.from({ length: 64 }, (_, idx) =>
      spawnPlume((idx / 64) * 135)
    )

    const spawnSpeck = (initialAge = 0): PmSpeck => ({
      x: BURN_X + (Math.random() - 0.5) * 12,
      y: BURN_Y - 6 + (Math.random() - 0.5) * 6,
      age: initialAge,
      maxAge: 130 + Math.random() * 65,
      r: 1.2 + Math.random() * 1.1,
      seed: Math.random() * Math.PI * 2,
    })

    const specks: PmSpeck[] = Array.from({ length: 54 }, (_, idx) =>
      spawnSpeck((idx / 54) * 150)
    )

    const soilDust: SoilDustParticle[] = Array.from({ length: 28 }, (_, idx) => ({
      x: 110 + ((idx * 17) % 340),
      y: GROUND_Y - 2 + (idx % 4) * 3,
      age: (idx / 28) * 52,
      maxAge: 42 + Math.random() * 24,
      radius: 1.6 + Math.random() * 1.5,
      len: 7 + Math.random() * 10,
    }))

    const ribbons: WindRibbon[] = Array.from({ length: 8 }, (_, idx) => ({
      x: (idx * 78) % LOGICAL_W,
      y: 44 + idx * 24,
      len: 54 + (idx % 3) * 20,
      amp: 3.5 + (idx % 2) * 2.2,
      phase: idx * 1.15,
      speedMul: 0.88 + (idx % 3) * 0.14,
    }))

    const clouds: CloudItem[] = [
      { x: 92, y: 54, scale: 0.95, speedMul: 0.45 },
      { x: 268, y: 42, scale: 1.15, speedMul: 0.55 },
      { x: 438, y: 66, scale: 0.82, speedMul: 0.4 },
    ]

    let turbineAngle = 0

    const stepAndDraw = (dt: number, advance: boolean, nowSec: number) => {
      const ws = windSpeedRef.current
      const normWind = ws / 25 // 0..1
      const hazeFactor = Math.max(0, Math.min(1, 1 - ws / 17))
      const frameScale = dt * 60

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)

      // 1. Atmospheric Sky Gradient (Clean Sky -> Stagnant Amber Haze)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
      const topR = Math.round(14 + hazeFactor * 116)
      const topG = Math.round(138 + hazeFactor * -38)
      const topB = Math.round(212 + hazeFactor * -142)
      const botR = Math.round(219 + hazeFactor * 18)
      const botG = Math.round(240 + hazeFactor * -22)
      const botB = Math.round(254 + hazeFactor * -68)
      skyGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`)
      skyGrad.addColorStop(1, `rgb(${botR}, ${botG}, ${botB})`)
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, LOGICAL_W, GROUND_Y)

      // Soft Sun Glow (attenuated by haze)
      ctx.save()
      const sunGrad = ctx.createRadialGradient(452, 54, 4, 452, 54, 58)
      sunGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.9 - hazeFactor * 0.42).toFixed(2)})`)
      sunGrad.addColorStop(0.4, `rgba(253, 224, 71, ${(0.35 - hazeFactor * 0.16).toFixed(2)})`)
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)')
      ctx.fillStyle = sunGrad
      ctx.beginPath()
      ctx.arc(452, 54, 58, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // 2. Drifting Clouds
      for (const cl of clouds) {
        if (advance) {
          cl.x += (0.04 + ws * 0.032) * cl.speedMul * frameScale
          if (cl.x - 45 > LOGICAL_W) cl.x = -45
        }
        drawCloud(ctx, cl.x, cl.y, cl.scale, 0.85 - hazeFactor * 0.32)
      }

      // 3. Distant Phnom Dong Rek Hills (Aerial Perspective)
      ctx.save()
      ctx.fillStyle = hazeFactor > 0.5
        ? `rgba(116, 120, 128, ${(0.32 - hazeFactor * 0.08).toFixed(2)})`
        : 'rgba(15, 118, 110, 0.22)'
      ctx.beginPath()
      ctx.moveTo(0, 226)
      ctx.quadraticCurveTo(84, 186, 180, 208)
      ctx.quadraticCurveTo(272, 226, 360, 192)
      ctx.quadraticCurveTo(450, 174, LOGICAL_W, 208)
      ctx.lineTo(LOGICAL_W, GROUND_Y)
      ctx.lineTo(0, GROUND_Y)
      ctx.closePath()
      ctx.fill()

      // Midground rolling treeline & countryside
      ctx.fillStyle = hazeFactor > 0.5 ? 'rgba(63, 114, 78, 0.45)' : 'rgba(21, 128, 61, 0.36)'
      ctx.beginPath()
      ctx.moveTo(0, 240)
      ctx.quadraticCurveTo(130, 226, 265, 242)
      ctx.quadraticCurveTo(395, 232, LOGICAL_W, 240)
      ctx.lineTo(LOGICAL_W, GROUND_Y)
      ctx.lineTo(0, GROUND_Y)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // 4. Stagnant Ground Haze Veil when calm/moderate
      if (hazeFactor > 0.05) {
        const hazeLayer = ctx.createLinearGradient(0, 120, 0, GROUND_Y)
        hazeLayer.addColorStop(0, 'rgba(180, 83, 9, 0)')
        hazeLayer.addColorStop(0.55, `rgba(180, 83, 9, ${(hazeFactor * 0.16).toFixed(3)})`)
        hazeLayer.addColorStop(1, `rgba(146, 64, 14, ${(hazeFactor * 0.28).toFixed(3)})`)
        ctx.fillStyle = hazeLayer
        ctx.fillRect(0, 120, LOGICAL_W, GROUND_Y - 120)
      }

      // 5. Wind Streamline Ribbons (subtle tapered flow)
      if (ws >= 1) {
        const ribbonAlpha = 0.14 + normWind * 0.44
        const ribbonSpeed = (0.28 + ws * 0.28) * frameScale
        ctx.save()
        ctx.lineCap = 'round'
        for (const rb of ribbons) {
          if (advance) {
            rb.x += ribbonSpeed * rb.speedMul
            if (rb.x - rb.len > LOGICAL_W) rb.x = -rb.len
          }
          const grad = ctx.createLinearGradient(rb.x, rb.y, rb.x + rb.len, rb.y)
          grad.addColorStop(0, 'rgba(255, 255, 255, 0)')
          grad.addColorStop(0.5, `rgba(255, 255, 255, ${ribbonAlpha.toFixed(2)})`)
          grad.addColorStop(1, `rgba(224, 242, 254, ${(ribbonAlpha * 0.75).toFixed(2)})`)
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.6 + normWind * 0.6
          ctx.beginPath()
          let lastX = rb.x
          let lastY = rb.y
          for (let dx = 0; dx <= rb.len; dx += 6) {
            const px = rb.x + dx
            const py =
              rb.y +
              Math.sin(px * 0.036 + rb.phase + nowSec * (1.8 + normWind * 2.2)) *
                rb.amp *
                (0.35 + normWind * 0.65)
            if (dx === 0) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
            lastX = px
            lastY = py
          }
          ctx.stroke()

          // Subtle directional arrowhead when wind >= 5 km/h
          if (ws >= 5) {
            ctx.strokeStyle = `rgba(224, 242, 254, ${(ribbonAlpha * 0.85).toFixed(2)})`
            ctx.beginPath()
            ctx.moveTo(lastX - 5, lastY - 3)
            ctx.lineTo(lastX, lastY)
            ctx.lineTo(lastX - 5, lastY + 3)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      // 6. Ground Strata & Rural Road
      ctx.save()
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_H)
      groundGrad.addColorStop(0, '#166534')
      groundGrad.addColorStop(0.35, '#14532d')
      groundGrad.addColorStop(1, '#0f3d22')
      ctx.fillStyle = groundGrad
      ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y)

      // Dry soil shoulder + asphalt community road
      ctx.fillStyle = '#a89274'
      ctx.fillRect(0, GROUND_Y, LOGICAL_W, 4)
      ctx.fillStyle = '#475569'
      ctx.fillRect(0, GROUND_Y + 4, LOGICAL_W, 14)
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.48)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([12, 10])
      ctx.beginPath()
      ctx.moveTo(0, GROUND_Y + 11)
      ctx.lineTo(LOGICAL_W, GROUND_Y + 11)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()

      // 7. Community Houses, School/Health Post & Swaying Trees
      const swayRad = -((ws * 0.011) + (advance ? Math.sin(nowSec * (2 + ws * 0.2)) * normWind * 0.06 : 0))
      drawLeafyTree(ctx, 144, GROUND_Y, 0.85, swayRad)
      drawHouse(ctx, 166, GROUND_Y, 34, 24, '#0284c7', '#f8fafc')
      drawHouse(ctx, 206, GROUND_Y, 54, 34, '#0369a1', '#ffffff', true)
      drawHouse(ctx, 266, GROUND_Y, 32, 22, '#0ea5e9', '#f1f5f9')
      drawLeafyTree(ctx, 316, GROUND_Y, 1.05, swayRad * 1.1)
      drawLeafyTree(ctx, 340, GROUND_Y, 0.78, swayRad * 0.95)

      // 8. Agricultural Stubble Burn Source (Left)
      ctx.save()
      // Charred mound
      ctx.fillStyle = '#451a03'
      ctx.beginPath()
      ctx.ellipse(BURN_X, GROUND_Y - 1, 24, 6.5, 0, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#78350f'
      ctx.beginPath()
      ctx.ellipse(BURN_X, GROUND_Y, 24, 3.5, 0, 0, Math.PI * 2)
      ctx.fill()

      // Ember glow
      const emberPulse = advance ? 0.82 + Math.sin(nowSec * 7) * 0.18 : 1
      const flameTilt = normWind * 9
      const emberGrad = ctx.createRadialGradient(BURN_X, BURN_Y, 2, BURN_X, BURN_Y, 22)
      emberGrad.addColorStop(0, `rgba(251, 146, 60, ${(0.55 * emberPulse).toFixed(2)})`)
      emberGrad.addColorStop(1, 'rgba(234, 88, 12, 0)')
      ctx.fillStyle = emberGrad
      ctx.beginPath()
      ctx.arc(BURN_X, BURN_Y, 22, 0, Math.PI * 2)
      ctx.fill()

      // Flickering flame tongues tilted by wind
      const flicker = advance ? Math.sin(nowSec * 11) * 2.2 : 0
      ctx.fillStyle = '#ea580c'
      ctx.beginPath()
      ctx.moveTo(BURN_X - 11, GROUND_Y - 2)
      ctx.quadraticCurveTo(BURN_X - 6 + flameTilt * 0.5, BURN_Y - 18 + flicker, BURN_X + flameTilt, BURN_Y - 18 - flicker)
      ctx.quadraticCurveTo(BURN_X + 7 + flameTilt * 0.4, BURN_Y - 10, BURN_X + 11, GROUND_Y - 2)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#fbbf24'
      ctx.beginPath()
      ctx.moveTo(BURN_X - 6, GROUND_Y - 2)
      ctx.quadraticCurveTo(BURN_X - 2 + flameTilt * 0.4, BURN_Y - 11 - flicker * 0.6, BURN_X + flameTilt * 0.7, BURN_Y - 11 + flicker * 0.5)
      ctx.quadraticCurveTo(BURN_X + 4, GROUND_Y - 6, BURN_X + 6, GROUND_Y - 2)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // 9. Multi-Layered Buoyant Smoke Plume & Entrained PM2.5 Specks
      const advectX = ws * 0.175 * frameScale
      for (const p of plume) {
        if (advance) {
          p.age += frameScale
          if (p.age >= p.maxAge || p.x > LOGICAL_W + 40) {
            Object.assign(p, spawnPlume(0))
          } else {
            const lifeRatio = p.age / p.maxAge
            // Calm wind: buoyancy lifts then stalls into a thick dome around y=145..210
            const targetVy =
              ws < 5
                ? -0.45 * (1 - lifeRatio * 0.94)
                : ws <= 15
                  ? -0.34 * (1 - lifeRatio * 0.72)
                  : -0.22 * (1 - lifeRatio * 0.8)
            p.vy += (targetVy - p.vy) * 0.07 * frameScale
            const turbX =
              Math.sin(nowSec * 2.1 + p.seed + p.age * 0.06) * (0.28 + normWind * 0.55) * frameScale
            const turbY =
              Math.cos(nowSec * 1.8 + p.seed) * (0.2 + normWind * 0.35) * frameScale
            // In calm air, slight lateral dome spreading over the community
            const domeDrift = ws < 5 ? (0.45 + Math.sin(p.seed) * 0.25) * frameScale : 0
            p.x += advectX + domeDrift + turbX
            p.y += p.vy * frameScale + turbY
          }
        } else if (p.age > 0) {
          const t = p.age / p.maxAge
          p.x = BURN_X + (ws < 5 ? p.age * 0.55 : advectX * p.age * 0.85) + Math.sin(p.seed) * 16
          p.y = BURN_Y - t * (ws < 5 ? 74 : ws <= 15 ? 62 : 44) + Math.cos(p.seed) * 12
        }

        const life = Math.min(1, p.age / p.maxAge)
        const dilution = 1 - normWind * 0.62
        const puffAlpha = Math.sin(life * Math.PI) * 0.34 * dilution
        const puffRadius = p.radius * (1 + life * (ws < 5 ? 2.5 : 3.2))

        const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, puffRadius)
        if (ws < 5) {
          grad.addColorStop(0, `rgba(146, 64, 14, ${puffAlpha.toFixed(3)})`)
          grad.addColorStop(0.55, `rgba(120, 113, 108, ${(puffAlpha * 0.65).toFixed(3)})`)
          grad.addColorStop(1, 'rgba(120, 113, 108, 0)')
        } else {
          grad.addColorStop(0, `rgba(100, 116, 139, ${puffAlpha.toFixed(3)})`)
          grad.addColorStop(1, 'rgba(100, 116, 139, 0)')
        }
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(p.x, p.y, puffRadius, 0, Math.PI * 2)
        ctx.fill()
      }

      // Entrained PM2.5 Specks
      for (const sp of specks) {
        if (advance) {
          sp.age += frameScale
          if (sp.age >= sp.maxAge || sp.x > LOGICAL_W + 20) {
            Object.assign(sp, spawnSpeck(0))
          } else {
            const life = sp.age / sp.maxAge
            const domeSpread = ws < 5 ? (0.52 + Math.cos(sp.seed) * 0.25) * frameScale : 0
            const vy =
              ws < 5
                ? -0.38 * (1 - life * 0.96) * frameScale
                : -0.26 * (1 - life * 0.75) * frameScale
            sp.x +=
              advectX +
              domeSpread +
              Math.sin(nowSec * 2.5 + sp.seed) * (0.25 + normWind * 0.4) * frameScale
            sp.y += vy + Math.cos(nowSec * 2.1 + sp.seed) * 0.22 * frameScale
          }
        } else if (sp.age > 0) {
          const t = sp.age / sp.maxAge
          sp.x = BURN_X + (ws < 5 ? sp.age * 0.55 : advectX * sp.age * 0.85) + Math.cos(sp.seed) * 14
          sp.y = BURN_Y - t * (ws < 5 ? 72 : 52) + Math.sin(sp.seed) * 12
        }

        const life = Math.min(1, sp.age / sp.maxAge)
        const alpha = Math.sin(life * Math.PI) * (0.9 - normWind * 0.45)
        ctx.fillStyle = `rgba(220, 38, 38, ${alpha.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // 10. Coarse PM10 Soil Dust Saltation along dry ground when Wind > 15 km/h
      if (ws > 15) {
        const kickStrength = (ws - 15) / 10
        ctx.save()
        for (const sd of soilDust) {
          if (advance) {
            sd.age += frameScale
            if (sd.age >= sd.maxAge || sd.x > LOGICAL_W + 10) {
              sd.x = 110 + Math.random() * 280
              sd.y = GROUND_Y - 1 + Math.random() * 5
              sd.age = 0
            } else {
              sd.x += ws * 0.16 * frameScale
              sd.y -= Math.sin((sd.age / sd.maxAge) * Math.PI) * 0.45 * frameScale
            }
          }
          const alpha = Math.sin((sd.age / sd.maxAge) * Math.PI) * 0.72 * kickStrength
          ctx.strokeStyle = `rgba(217, 119, 6, ${(alpha * 0.6).toFixed(2)})`
          ctx.lineWidth = sd.radius
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(sd.x - sd.len * kickStrength, sd.y)
          ctx.lineTo(sd.x, sd.y)
          ctx.stroke()

          ctx.fillStyle = `rgba(180, 83, 9, ${alpha.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(sd.x, sd.y, sd.radius * 0.85, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      // 11. Segmented Cloth Windsock at x=402
      const sockBaseX = 402
      const sockTopY = 204
      ctx.save()
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(sockBaseX, GROUND_Y)
      ctx.lineTo(sockBaseX, sockTopY)
      ctx.stroke()

      // Swivel arm
      ctx.strokeStyle = '#475569'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(sockBaseX, sockTopY + 1)
      ctx.lineTo(sockBaseX + 5, sockTopY + 1)
      ctx.stroke()

      // 5 segmented cones responding to wind inflation
      const liftRatio = Math.min(1, ws / 16)
      const baseAngle = (Math.PI / 2) * (1 - liftRatio) + 0.06
      const segments = 5
      const segLen = 5.2
      let sx = sockBaseX + 5
      let sy = sockTopY + 1
      for (let s = 0; s < segments; s++) {
        const wave = advance
          ? Math.sin(nowSec * (3.2 + ws * 0.48) - s * 0.75) * (0.03 + normWind * 0.14)
          : 0
        const sag = (1 - liftRatio) * s * 0.06
        const ang = baseAngle + wave + sag
        const nx = sx + Math.cos(ang) * segLen
        const ny = sy + Math.sin(ang) * segLen
        const w1 = 4.2 - s * 0.48
        const w2 = 4.2 - (s + 1) * 0.48
        const px = -Math.sin(ang)
        const py = Math.cos(ang)
        ctx.fillStyle = s % 2 === 0 ? '#ea580c' : '#f8fafc'
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'
        ctx.lineWidth = 0.6
        ctx.beginPath()
        ctx.moveTo(sx + px * w1, sy + py * w1)
        ctx.lineTo(nx + px * w2, ny + py * w2)
        ctx.lineTo(nx - px * w2, ny - py * w2)
        ctx.lineTo(sx - px * w1, sy - py * w1)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        sx = nx
        sy = ny
      }
      ctx.restore()

      // 12. Modern Tapered Wind Turbine at x=474, hub y=156
      if (advance) {
        turbineAngle += (0.008 + ws * 0.013) * frameScale
      }
      ctx.save()
      // Tapered mast
      ctx.fillStyle = '#e2e8f0'
      ctx.strokeStyle = '#64748b'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(471, GROUND_Y)
      ctx.lineTo(472.5, 156)
      ctx.lineTo(475.5, 156)
      ctx.lineTo(477, GROUND_Y)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Concrete base
      ctx.fillStyle = '#64748b'
      ctx.fillRect(468, GROUND_Y - 3, 12, 3)

      // Nacelle
      ctx.fillStyle = '#f8fafc'
      ctx.strokeStyle = '#475569'
      ctx.beginPath()
      ctx.roundRect(470, 152, 13, 7, 3)
      ctx.fill()
      ctx.stroke()

      // 3 Aerodynamic Blades
      ctx.translate(474, 156)
      ctx.rotate(turbineAngle)
      for (let b = 0; b < 3; b++) {
        ctx.rotate((Math.PI * 2) / 3)
        ctx.fillStyle = '#f8fafc'
        ctx.strokeStyle = '#475569'
        ctx.lineWidth = 0.9
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(-3.6, -15, -1.6, -34)
        ctx.lineTo(0.8, -36)
        ctx.quadraticCurveTo(2.4, -17, 1.5, 0)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      ctx.fillStyle = '#0369a1'
      ctx.beginPath()
      ctx.arc(0, 0, 3.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // 13. Crisp Ground Labels
      ctx.save()
      ctx.font = `600 10px ${FONT_SANS}`
      ctx.textAlign = 'center'
      ctx.fillStyle = 'rgba(248, 250, 252, 0.92)'
      ctx.fillText('จุดเผา / แหล่งควัน', BURN_X, GROUND_Y + 29)
      ctx.fillText('ชุมชน • โรงเรียน • รพ.สต.', 234, GROUND_Y + 29)
      ctx.fillText('วัดความเร็วลม', 436, GROUND_Y + 29)
      ctx.restore()
    }

    redrawStaticRef.current = () => stepAndDraw(1 / 60, false, 0)

    if (reducedMotion) {
      stepAndDraw(1 / 60, false, 0)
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
        stepAndDraw(dt, true, ms * 0.001)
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
      {/* Interactive Wind Controls */}
      <div className="learn-control-bar">
        <div className="learn-slider-group">
          <div className="learn-slider-head">
            <label htmlFor="learn-wind-slider">
              <Wind size={15} className="learn-inline-icon" />
              ปรับความเร็วลมจำลอง
            </label>
            <strong className="learn-slider-readout tabular-nums">
              {windSpeed} km/h
            </strong>
          </div>
          <input
            id="learn-wind-slider"
            type="range"
            min={0}
            max={25}
            step={1}
            value={windSpeed}
            onChange={(e) => setWind(Number(e.target.value))}
            className="learn-range-input"
          />
          <div className="learn-range-ticks tabular-nums">
            <span>0 (นิ่ง)</span>
            <span>5 km/h</span>
            <span>15 km/h</span>
            <span>25 km/h</span>
          </div>
        </div>

        <div className="learn-preset-group" aria-label="เลือกค่าลมตัวอย่าง">
          <button
            type="button"
            className={`btn btn-sm ${windSpeed < 5 ? 'btn-primary' : ''}`}
            onClick={() => setWind(2)}
          >
            ลมสงบ (2)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${windSpeed >= 5 && windSpeed <= 15 ? 'btn-primary' : ''}`}
            onClick={() => setWind(10)}
          >
            ปานกลาง (10)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${windSpeed > 15 ? 'btn-primary' : ''}`}
            onClick={() => setWind(20)}
          >
            ลมแรง (20)
          </button>
          {typeof liveWindKmh === 'number' && Number.isFinite(liveWindKmh) && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setWind(Math.min(25, Math.max(0, Math.round(liveWindKmh))))}
            >
              ใช้ค่าลมศรีสะเกษ ({liveWindKmh.toFixed(0)} km/h)
            </button>
          )}
        </div>
      </div>

      {/* Visual + Explanation */}
      <div className="learn-sim-grid">
        <div className="learn-canvas-card" aria-label="แอนิเมชันจำลองการกระจายตัวของฝุ่นตามความเร็วลม">
          <div className="learn-canvas-head">
            <span className={`learn-pill learn-pill-${band.tone}`}>
              <Compass size={14} />
              {band.label}
            </span>
            {windSpeed > 15 ? (
              <span className="learn-pill learn-pill-warning">
                ลมแรงอาจพัดฝุ่นดิน PM10 ฟุ้งขึ้นเล็กน้อย
              </span>
            ) : windSpeed >= 5 ? (
              <span className="learn-pill learn-pill-neutral">
                พื้นที่ปลายลมอาจรับกลุ่มควัน →
              </span>
            ) : (
              <span className="learn-pill learn-pill-neutral">
                ควันลอยค้างเป็นโดมเหนือชุมชน
              </span>
            )}
          </div>

          <div className="learn-stage-frame" style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}>
            <canvas
              ref={canvasRef}
              className="learn-svg-stage"
              role="img"
              aria-label={`จำลองการพัดกระจายฝุ่นที่ความเร็วลม ${windSpeed} กิโลเมตรต่อชั่วโมง`}
            />

            <div className="learn-stage-hud">
              <span className="learn-hud-chip">
                PM2.5 จำลอง: <strong className="tabular-nums">{simulatedPm25} µg/m³</strong>
              </span>
              <span className="learn-hud-chip">
                การระบาย: <strong>{band.dispersionLabel}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="learn-explain-card">
          <h3 className="learn-explain-title">{band.headline}</h3>
          <p className="learn-explain-body">
            <Info size={15} className="learn-inline-icon" />
            {band.detail}
          </p>

          <div className="learn-list-block">
            <h4>จุดสังเกตสำคัญ (เกณฑ์ 5 และ 15 km/h)</h4>
            <ul>
              <li><strong>&lt; 5 km/h:</strong> ฝุ่นระบายไม่ทัน เกิดการสะสมตัวสูงใกล้พื้น</li>
              <li><strong>5–15 km/h:</strong> ระบายปานกลาง ต้องระวังทิศทางลมจากจุดความร้อน</li>
              <li><strong>&gt; 15 km/h:</strong> พัด PM2.5 ออกไว แต่อาจพัดฝุ่นดิน PM10 ขึ้นมาได้</li>
            </ul>
          </div>

          <div className="learn-callout-box">
            <strong>ข้อแนะนำ:</strong> {band.watchOut}
          </div>
        </div>
      </div>
    </div>
  )
}
