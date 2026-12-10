import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react'

type PmScenarioKey = 'coarse' | 'fine' | 'both'
type MaskMode = 'none' | 'surgical' | 'n95'

interface PmScenarioConfig {
  key: PmScenarioKey
  tabLabel: string
  pm10Sample: number
  pm25Sample: number
  badgeText: string
  badgeTone: 'warning' | 'danger'
  headline: string
  meaning: string
  causes: string[]
  actions: string[]
  pm10Count: number
  pm25Count: number
}

const LOGICAL_W = 540
const LOGICAL_H = 340

const MAG_CX = 438
const MAG_CY = 208
const MAG_R = 66

const SCENARIOS: Record<PmScenarioKey, PmScenarioConfig> = {
  coarse: {
    key: 'coarse',
    tabLabel: 'PM10 มาก · PM2.5 น้อย',
    pm10Sample: 135,
    pm25Sample: 18,
    badgeText: 'ฝุ่นหยาบเด่น (ดักได้ที่โพรงจมูก)',
    badgeTone: 'warning',
    headline: 'ฝุ่นขนาดใหญ่ฟุ้งกระจาย แต่ยังไม่เกิดควันเผาไหม้รุนแรง',
    meaning:
      'อนุภาคส่วนใหญ่มีขนาด 2.5–10 ไมครอน (PM10) มักติดค้างที่ขนจมูกและเยื่อบุทางเดินหายใจส่วนบน ทำให้ระคายเคืองตา จมูก และลำคอ แต่ไม่ค่อยลงลึกถึงถุงลมปอด',
    causes: [
      'ถนนลูกรัง รถบรรทุกดิน หรือเขตก่อสร้างใกล้เคียง',
      'ลมพัดฝุ่นดินและละอองเกสรช่วงอากาศแห้งแล้ง',
      'การเก็บเกี่ยว/ไถพรวนดินทางการเกษตร',
    ],
    actions: [
      'หน้ากากอนามัยทั่วไปหรือ N95 ช่วยกรองฝุ่นหยาบได้ดี',
      'ล้างจมูกด้วยน้ำเกลือและกลั้วคอหลังกลับเข้าบ้าน',
      'สวมแว่นกันลมเมื่อขับขี่ผ่านพื้นที่ก่อสร้างหรือถนนฝุ่น',
    ],
    pm10Count: 15,
    pm25Count: 3,
  },
  fine: {
    key: 'fine',
    tabLabel: 'PM10 น้อย · PM2.5 มาก',
    pm10Sample: 42,
    pm25Sample: 58,
    badgeText: 'ฝุ่นละเอียดอันตราย (ทะลุถึงถุงลมปอด)',
    badgeTone: 'danger',
    headline: 'ฝุ่นจิ๋วจากการเผาไหม้หนาแน่น แม้ท้องฟ้าอาจดูไม่ขุ่นเท่าพายุฝุ่น',
    meaning:
      'สัดส่วนหลักเป็นอนุภาคเล็กกว่า 2.5 ไมครอน (PM2.5) ซึ่งขนจมูกดักไม่ทัน สามารถแทรกซึมลึกถึงถุงลมปอดและซึมเข้าสู่กระแสเลือด เพิ่มความเสี่ยงโรคทางเดินหายใจและหัวใจ',
    causes: [
      'การเผาในที่โล่ง (เผาตอซังข้าว เผาขยะ ไฟป่า)',
      'ควันไอเสียเครื่องยนต์ดีเซลและการจราจรหนาแน่น',
      'ควันธูป การปิ้งย่าง หรือการเผาไหม้เชื้อเพลิงที่ไม่สมบูรณ์',
    ],
    actions: [
      'ต้องสวมหน้ากาก N95 / KN95 ที่แนบสนิท (หน้ากากผ้า/อนามัยกัน PM2.5 ได้น้อย)',
      'ปิดประตูหน้าต่างให้มิดชิด และเปิดเครื่องฟอกอากาศแผ่นกรอง HEPA',
      'งดออกกำลังกายหนักกลางแจ้ง โดยเฉพาะเด็ก ผู้สูงอายุ และผู้ป่วยโรคปอด/หัวใจ',
    ],
    pm10Count: 4,
    pm25Count: 22,
  },
  both: {
    key: 'both',
    tabLabel: 'สูงทั้งคู่ (PM10 + PM2.5)',
    pm10Sample: 165,
    pm25Sample: 76,
    badgeText: 'วิกฤตฝุ่นผสม (ทั้งฝุ่นหยาบและควันเผาไหม้)',
    badgeTone: 'danger',
    headline: 'มีทั้งฝุ่นฟุ้งกระจายและควันเผาไหม้สะสมในอากาศพร้อมกัน',
    meaning:
      'ร่างกายได้รับผลกระทบสองต่อ ทั้งการระคายเคืองตา/จมูก/ลำคอจาก PM10 และอันตรายระยะยาวต่อปอดและหลอดเลือดจาก PM2.5 มักเกิดร่วมกับภาวะลมสงบหรืออากาศปิด',
    causes: [
      'การเผาไหม้/จราจรหนาแน่น เกิดร่วมกับเขตก่อสร้างหรือพายุฝุ่น',
      'สภาพอากาศปิด (อุณหภูมิผกผัน) กักฝุ่นทุกขนาดไว้ใกล้พื้นดิน',
      'กลุ่มหมอกควันข้ามแดนพัดเข้ามาสะสมในพื้นที่แอ่งกระทะ',
    ],
    actions: [
      'งดกิจกรรมกลางแจ้งทุกประเภท กลุ่มเสี่ยงควรอยู่ภายในอาคารตลอดวัน',
      'หากจำเป็นต้องออกนอกบ้านให้สวม N95 + แว่นตา และรีบกลับเข้าที่ร่ม',
      'ติดตามค่าฝุ่นรายชั่วโมงบนหน้าหลักก่อนวางแผนเดินทาง',
    ],
    pm10Count: 14,
    pm25Count: 19,
  },
}

const MASK_OPTIONS: Array<{
  key: MaskMode
  label: string
  pm10BlockRate: number
  pm25BlockRate: number
  icon: typeof Shield
}> = [
  { key: 'none', label: 'ไม่สวมหน้ากาก', pm10BlockRate: 0, pm25BlockRate: 0, icon: ShieldOff },
  { key: 'surgical', label: 'หน้ากากอนามัย', pm10BlockRate: 0.85, pm25BlockRate: 0.32, icon: Shield },
  { key: 'n95', label: 'หน้ากาก N95', pm10BlockRate: 0.96, pm25BlockRate: 0.95, icon: ShieldCheck },
]

interface BezierSeg {
  x0: number
  y0: number
  cx1: number
  cy1: number
  cx2: number
  cy2: number
  x1: number
  y1: number
}

function evalCubic(seg: BezierSeg, t: number): { x: number; y: number } {
  const u = 1 - t
  const tt = t * t
  const uu = u * u
  const uuu = uu * u
  const ttt = tt * t
  return {
    x: uuu * seg.x0 + 3 * uu * t * seg.cx1 + 3 * u * tt * seg.cx2 + ttt * seg.x1,
    y: uuu * seg.y0 + 3 * uu * t * seg.cy1 + 3 * u * tt * seg.cy2 + ttt * seg.y1,
  }
}

// Calibrated to the 540x340 medical SVG airway centerline
const SEG_NASAL: BezierSeg = {
  x0: 114,
  y0: 103,
  cx1: 144,
  cy1: 88,
  cx2: 178,
  cy2: 88,
  x1: 202,
  y1: 99,
}

const SEG_PHARYNX_TRACHEA: BezierSeg = {
  x0: 202,
  y0: 99,
  cx1: 213,
  cy1: 106,
  cx2: 210,
  cy2: 146,
  x1: 210,
  y1: 196,
}

const SEG_BRONCHUS_LEFT: BezierSeg = {
  x0: 210,
  y0: 196,
  cx1: 192,
  cy1: 210,
  cx2: 176,
  cy2: 226,
  x1: 165,
  y1: 250,
}

const SEG_BRONCHUS_RIGHT: BezierSeg = {
  x0: 210,
  y0: 196,
  cx1: 228,
  cy1: 210,
  cx2: 244,
  cy2: 226,
  x1: 255,
  y1: 250,
}

interface AirParticle {
  kind: 'pm10' | 'pm25'
  progress: number // 0..1
  speed: number
  spreadY: number
  laneY: number
  size: number
  branch: 'left' | 'right'
  blockedAtMask: boolean
  seed: number
}

interface MagMicroParticle {
  t: number // 0..1: alveolar air -> crossing membrane -> capillary stream
  xSeed: number
  speed: number
}

interface RedBloodCell {
  t: number
  speed: number
  offsetY: number
}

interface DeflectSpark {
  x: number
  y: number
  life: number
  color: string
}

function sampleApproach(t: number, spreadY: number) {
  const seg: BezierSeg = {
    x0: 10,
    y0: 102 + spreadY,
    cx1: 42,
    cy1: 102 + spreadY * 0.72,
    cx2: 78,
    cy2: 103 + spreadY * 0.28,
    x1: 112,
    y1: 103 + spreadY * 0.08,
  }
  return evalCubic(seg, t)
}

function sampleFinePath(p: number, branch: 'left' | 'right', spreadY: number, laneY: number) {
  // 0..0.28 approach, 0.28..0.48 nasal, 0.48..0.72 trachea, 0.72..1.0 bronchus->alveoli
  if (p < 0.28) {
    return sampleApproach(p / 0.28, spreadY)
  }
  if (p < 0.48) {
    const pt = evalCubic(SEG_NASAL, (p - 0.28) / 0.2)
    return { x: pt.x, y: pt.y + laneY * 0.5 }
  }
  if (p < 0.72) {
    const pt = evalCubic(SEG_PHARYNX_TRACHEA, (p - 0.48) / 0.24)
    return { x: pt.x + laneY * 0.55, y: pt.y }
  }
  const seg = branch === 'left' ? SEG_BRONCHUS_LEFT : SEG_BRONCHUS_RIGHT
  const pt = evalCubic(seg, (p - 0.72) / 0.28)
  return { x: pt.x + laneY * 0.35, y: pt.y }
}

export function PmRatioSimulator() {
  const [scenario, setScenario] = useState<PmScenarioKey>('fine')
  const [maskMode, setMaskMode] = useState<MaskMode>('none')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const active = SCENARIOS[scenario]

  const maskSpec = useMemo(
    () => MASK_OPTIONS.find((m) => m.key === maskMode) ?? MASK_OPTIONS[0],
    [maskMode]
  )

  const impactStats = useMemo(() => {
    const pm10BlockedMask = Math.round(maskSpec.pm10BlockRate * 100)
    const pm25BlockedMask = Math.round(maskSpec.pm25BlockRate * 100)
    const pm25ReachingLung = Math.max(0, 100 - pm25BlockedMask)
    return { pm10BlockedMask, pm25BlockedMask, pm25ReachingLung }
  }, [maskSpec])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 2.5))
    canvas.width = LOGICAL_W * dpr
    canvas.height = LOGICAL_H * dpr

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const particles: AirParticle[] = []
    for (let i = 0; i < active.pm10Count; i++) {
      const ratio = (i + 0.5) / active.pm10Count
      const spread = ((i % 7) - 3) * 10.5 + Math.sin(i * 2.1) * 4
      particles.push({
        kind: 'pm10',
        progress: (i / active.pm10Count) * 0.85,
        speed: 0.0036 + (i % 3) * 0.0005,
        spreadY: spread,
        laneY: ((i % 3) - 1) * 2.4,
        size: 4.1 + (i % 3) * 0.75,
        branch: i % 2 === 0 ? 'left' : 'right',
        blockedAtMask: ratio <= maskSpec.pm10BlockRate,
        seed: i * 1.73,
      })
    }
    for (let i = 0; i < active.pm25Count; i++) {
      const ratio = (i + 0.5) / active.pm25Count
      const spread = ((i % 9) - 4) * 8.2 + Math.cos(i * 1.9) * 3
      particles.push({
        kind: 'pm25',
        progress: (i / active.pm25Count) * 0.96,
        speed: 0.0044 + (i % 4) * 0.0005,
        spreadY: spread,
        laneY: ((i % 5) - 2) * 1.6,
        size: 2.1 + (i % 2) * 0.45,
        branch: i % 2 === 0 ? 'left' : 'right',
        blockedAtMask: ratio <= maskSpec.pm25BlockRate,
        seed: i * 2.41,
      })
    }

    // Magnified PM2.5 particles inside the Alveoli -> Capillary zoom lens
    const unblockedFineCount = Math.max(
      0,
      Math.round((active.pm25Count * (1 - maskSpec.pm25BlockRate)) / 2.2)
    )
    const magSpecks: MagMicroParticle[] = Array.from({ length: unblockedFineCount }, (_, idx) => ({
      t: idx / Math.max(1, unblockedFineCount),
      xSeed: -32 + ((idx * 19) % 58),
      speed: 0.0045 + (idx % 3) * 0.0008,
    }))

    // Biconcave red blood cells inside the magnified capillary vessel
    const rbcList: RedBloodCell[] = Array.from({ length: 7 }, (_, idx) => ({
      t: idx / 7,
      speed: 0.0036,
      offsetY: (idx % 2 === 0 ? -1 : 1) * 4.5,
    }))

    const sparks: DeflectSpark[] = []
    const maskX = maskMode === 'n95' ? 96 : 101

    const drawFrame = (advance: boolean, nowSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H)

      // 1. Subtle Inhalation Airflow Streamlines (left intake cone -> nostril)
      ctx.save()
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.22)'
      ctx.lineWidth = 1.25
      ctx.setLineDash([12, 10])
      ctx.lineDashOffset = advance ? -(nowSec * 36) : 0
      for (const offset of [-30, -14, 0, 14, 30]) {
        ctx.beginPath()
        ctx.moveTo(10, 102 + offset)
        ctx.bezierCurveTo(
          42,
          102 + offset * 0.72,
          76,
          103 + offset * 0.28,
          maskMode === 'none' ? 112 : maskX - 2,
          103 + offset * 0.14
        )
        ctx.stroke()
      }
      ctx.restore()

      // 2. Soft aerodynamic mask deflection sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]
        if (advance) sp.life -= 0.06
        if (sp.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.strokeStyle = sp.color
        ctx.globalAlpha = sp.life * 0.45
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, (1 - sp.life) * 8 + 2, -Math.PI * 0.45, Math.PI * 0.45)
        ctx.stroke()
        ctx.restore()
      }

      // 3. Respiratory Particles (Intake -> Nasal / Lung)
      for (const pt of particles) {
        if (advance) {
          pt.progress += pt.speed
          const maxP = pt.blockedAtMask ? 0.39 : pt.kind === 'pm10' ? 0.47 : 1
          if (pt.progress >= maxP) {
            if (pt.blockedAtMask && sparks.length < 10) {
              sparks.push({
                x: maskX - 2,
                y: 103 + pt.spreadY * 0.18,
                life: 1,
                color: pt.kind === 'pm10' ? '#d97706' : '#059669',
              })
            }
            pt.progress = 0
          }
        }

        let x = 0
        let y = 0
        let alpha = 1

        if (pt.blockedAtMask && pt.progress > 0.24) {
          // Graceful aerodynamic deflection backwards along mask surface
          const bounceT = (pt.progress - 0.24) / 0.15
          const startPos = sampleApproach(0.86, pt.spreadY)
          const dir = pt.spreadY >= 0 ? 1 : -1
          x = Math.min(maskX - 3, startPos.x) - bounceT * 24
          y = startPos.y + dir * Math.pow(bounceT, 0.85) * 24
          alpha = Math.max(0, 1 - bounceT)
        } else if (pt.kind === 'pm10') {
          if (pt.progress < 0.28) {
            const pos = sampleApproach(pt.progress / 0.28, pt.spreadY)
            x = pos.x
            y = pos.y
            if (pt.progress < 0.05) alpha = pt.progress / 0.05
          } else {
            // Decelerate and trap inside nasal cilia filter (0.28..0.47 -> nasal 0..0.48)
            const nasalT = ((pt.progress - 0.28) / 0.19) * 0.46
            const pos = evalCubic(SEG_NASAL, nasalT)
            x = pos.x
            y = pos.y + pt.laneY * 0.6 + Math.sin(nowSec * 5 + pt.seed) * 1.4
            alpha = Math.max(0, 1 - Math.max(0, (pt.progress - 0.39) / 0.08))
          }
        } else {
          const sample = sampleFinePath(pt.progress, pt.branch, pt.spreadY, pt.laneY)
          x = sample.x
          y = sample.y
          if (pt.progress < 0.05) alpha = pt.progress / 0.05
          if (pt.progress > 0.91) alpha = (1 - pt.progress) / 0.09
        }

        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

        if (pt.kind === 'pm10') {
          // Softly shaded coarse amber mineral grain (no harsh cartoon outline)
          ctx.translate(x, y)
          ctx.rotate(pt.seed + pt.progress * 3.5)
          const r = pt.size
          const grainGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1)
          grainGrad.addColorStop(0, '#fbbf24')
          grainGrad.addColorStop(0.7, '#d97706')
          grainGrad.addColorStop(1, '#b45309')
          ctx.fillStyle = grainGrad
          ctx.beginPath()
          ctx.moveTo(-r, -r * 0.25)
          ctx.quadraticCurveTo(-r * 0.5, -r, r * 0.15, -r * 0.9)
          ctx.quadraticCurveTo(r * 0.95, -r * 0.6, r * 0.92, r * 0.35)
          ctx.quadraticCurveTo(r * 0.3, r, -r * 0.7, r * 0.55)
          ctx.closePath()
          ctx.fill()
        } else {
          // Delicate luminous PM2.5 particle
          ctx.fillStyle = 'rgba(225, 29, 72, 0.22)'
          ctx.beginPath()
          ctx.arc(x, y, pt.size * 2.1, 0, Math.PI * 2)
          ctx.fill()

          ctx.fillStyle = '#e11d48'
          ctx.beginPath()
          ctx.arc(x, y, pt.size, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      // 4. Magnifying Lens Interior (Alveolar Membrane -> Capillary Bloodstream)
      ctx.save()
      ctx.beginPath()
      ctx.arc(MAG_CX, MAG_CY, MAG_R - 2, 0, Math.PI * 2)
      ctx.clip()

      // Biconcave Red Blood Cells drifting left-to-right along lower capillary (y ≈ 240..258)
      for (const rbc of rbcList) {
        if (advance) {
          rbc.t = (rbc.t + rbc.speed) % 1
        }
        const rx = MAG_CX - MAG_R + rbc.t * (MAG_R * 2 + 12) - 6
        const ry = MAG_CY + 38 + Math.sin(rbc.t * Math.PI * 2) * 3.5 + rbc.offsetY
        ctx.save()
        ctx.translate(rx, ry)
        ctx.fillStyle = '#dc2626'
        ctx.beginPath()
        ctx.ellipse(0, 0, 7.5, 4.4, -0.1, 0, Math.PI * 2)
        ctx.fill()
        // Inner biconcave dimple highlight
        ctx.fillStyle = '#fca5a5'
        ctx.globalAlpha = 0.55
        ctx.beginPath()
        ctx.ellipse(0, 0, 3.6, 1.8, -0.1, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // Magnified PM2.5 particles crossing alveolar wall into capillary bloodstream
      for (const mp of magSpecks) {
        if (advance) {
          mp.t = (mp.t + mp.speed) % 1
        }
        let mx = MAG_CX + mp.xSeed
        let my = MAG_CY - 22
        let mAlpha = 1

        if (mp.t < 0.45) {
          // Floating in alveolar air sac toward membrane (y: MAG_CY-36 -> MAG_CY+14)
          const k = mp.t / 0.45
          mx = MAG_CX + mp.xSeed + Math.sin(k * 5 + mp.xSeed) * 4
          my = MAG_CY - 36 + k * 50
          if (k < 0.15) mAlpha = k / 0.15
        } else {
          // Crosses permeable membrane and sweeps right with bloodstream
          const k = (mp.t - 0.45) / 0.55
          mx = MAG_CX + mp.xSeed + k * 66
          my = MAG_CY + 14 + Math.min(1, k * 2.2) * 26 + Math.sin(k * 6) * 2
          if (k > 0.8) mAlpha = (1 - k) / 0.2
        }

        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, mAlpha))
        ctx.fillStyle = 'rgba(225, 29, 72, 0.28)'
        ctx.beginPath()
        ctx.arc(mx, my, 6.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#e11d48'
        ctx.beginPath()
        ctx.arc(mx, my, 3.1, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      ctx.restore()
    }

    if (reducedMotion) {
      drawFrame(false, 0)
      return
    }

    let rafId = 0
    const tick = (ms: number) => {
      if (!document.hidden) {
        drawFrame(true, ms * 0.001)
      }
      rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    const onVisibility = () => {
      if (!document.hidden) {
        drawFrame(false, performance.now() * 0.001)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [active, maskSpec, maskMode])

  return (
    <div className="learn-sim-stack">
      {/* 1. Full-Width Proportional Size Reference (Hair vs PM10 vs PM2.5) */}
      <div className="learn-scale-grid" aria-label="เปรียบเทียบขนาดฝุ่นกับเส้นผมมนุษย์ตามสัดส่วน">
        <div className="learn-scale-card">
          <svg
            width="48"
            height="48"
            viewBox="0 0 48 48"
            className="learn-scale-thumb"
            aria-hidden="true"
          >
            <circle cx="24" cy="24" r="20" className="learn-scale-hair-circle" />
            <circle cx="24" cy="24" r="14" className="learn-scale-hair-ring" />
            <circle cx="24" cy="24" r="4" className="learn-scale-hair-core" />
          </svg>
          <div className="learn-scale-meta">
            <div className="learn-scale-head">
              <strong>เส้นผมมนุษย์</strong>
              <span className="learn-scale-badge learn-scale-badge-neutral tabular-nums">50–70 µm</span>
            </div>
            <p className="learn-scale-desc">เกณฑ์เทียบขนาด (มองเห็นด้วยตาเปล่า)</p>
          </div>
        </div>

        <div className="learn-scale-card">
          <svg
            width="48"
            height="48"
            viewBox="0 0 48 48"
            className="learn-scale-thumb"
            aria-hidden="true"
          >
            <circle cx="24" cy="24" r="20" className="learn-scale-ref-circle" />
            <circle cx="24" cy="24" r="6.5" fill="rgba(217, 119, 6, 0.18)" />
            <circle cx="24" cy="24" r="3.4" fill="#d97706" />
          </svg>
          <div className="learn-scale-meta">
            <div className="learn-scale-head">
              <strong>PM10 (ฝุ่นหยาบ)</strong>
              <span className="learn-scale-badge learn-scale-badge-amber tabular-nums">≤ 10 µm</span>
            </div>
            <p className="learn-scale-desc">เล็กกว่าเส้นผม 5–7 เท่า • ติดด่านขนจมูก</p>
          </div>
        </div>

        <div className="learn-scale-card">
          <svg
            width="48"
            height="48"
            viewBox="0 0 48 48"
            className="learn-scale-thumb"
            aria-hidden="true"
          >
            <circle cx="24" cy="24" r="20" className="learn-scale-ref-circle" />
            <circle cx="24" cy="24" r="4.5" fill="rgba(225, 29, 72, 0.16)" />
            <circle cx="24" cy="24" r="1.4" fill="#e11d48" />
          </svg>
          <div className="learn-scale-meta">
            <div className="learn-scale-head">
              <strong>PM2.5 (ฝุ่นละเอียด)</strong>
              <span className="learn-scale-badge learn-scale-badge-danger tabular-nums">≤ 2.5 µm</span>
            </div>
            <p className="learn-scale-desc">เล็กกว่าเส้นผม ~24 เท่า • ทะลุถึงถุงลมและเลือด</p>
          </div>
        </div>
      </div>

      {/* 2. Scenario Switcher */}
      <div className="learn-scenario-tabs" role="tablist" aria-label="เลือกสถานการณ์ PM10 และ PM2.5">
        {(Object.keys(SCENARIOS) as PmScenarioKey[]).map((key) => {
          const item = SCENARIOS[key]
          const isSelected = scenario === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`learn-scenario-tab ${isSelected ? 'active' : ''}`}
              onClick={() => setScenario(key)}
            >
              <span>{item.tabLabel}</span>
              <span className="learn-scenario-nums tabular-nums">
                PM10: {item.pm10Sample} · PM2.5: {item.pm25Sample} µg/m³
              </span>
            </button>
          )
        })}
      </div>

      {/* 3. Main Visual + Explanation Grid */}
      <div className="learn-sim-grid">
        <div className="learn-canvas-card learn-canvas-card-compact" aria-label="แอนิเมชันจำลองการเข้าสู่ทางเดินหายใจ">
          <div className="learn-canvas-head">
            <span className={`learn-pill learn-pill-${active.badgeTone}`}>
              {active.badgeTone === 'danger' ? <ShieldAlert size={14} /> : <AlertTriangle size={14} />}
              {active.badgeText}
            </span>
          </div>

          <div className="learn-mask-bar" role="group" aria-label="ทดลองสวมหน้ากากป้องกัน">
            <span className="learn-mask-label">
              <span className="learn-mask-label-icon" aria-hidden="true">
                <Shield size={14} />
              </span>
              ทดสอบหน้ากาก
            </span>
            <div className="learn-mask-toggle">
              {MASK_OPTIONS.map((opt) => {
                const Icon = opt.icon
                const isActive = maskMode === opt.key
                return (
                  <button
                    key={opt.key}
                    type="button"
                    data-mask={opt.key}
                    aria-pressed={isActive}
                    className={`learn-mask-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setMaskMode(opt.key)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Studio Medical SVG + 60fps Canvas Stage */}
          <div className="learn-stage-frame" style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}>
            <svg
              viewBox={`0 0 ${LOGICAL_W} ${LOGICAL_H}`}
              className="learn-svg-stage"
              role="img"
              aria-label={`ภาพเคลื่อนไหวจำลองทางเดินหายใจสถานการณ์ ${active.tabLabel}`}
            >
              <defs>
                <linearGradient id="lungLobeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fda4af" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#e11d48" stopOpacity="0.44" />
                </linearGradient>
                <linearGradient id="airwayGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.30" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0.24" />
                </linearGradient>
                <linearGradient id="maskSurgicalGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.88" />
                </linearGradient>
                <linearGradient id="maskN95Grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#d1fae5" stopOpacity="0.94" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.86" />
                </linearGradient>
                <clipPath id="alveoliZoomClip">
                  <circle cx={MAG_CX} cy={MAG_CY} r={MAG_R} />
                </clipPath>
              </defs>

              <rect x="0" y="0" width={LOGICAL_W} height={LOGICAL_H} className="learn-svg-bg" />

              {/* Proportional Human Side-Profile Silhouette */}
              <path
                d="M 188 22 C 146 22, 130 44, 128 66 L 124 76 L 108 100 C 106 105, 114 108, 122 108 L 122 115 C 115 117, 116 121, 123 122 C 117 125, 118 130, 123 132 C 119 140, 122 148, 134 148 Q 148 148, 152 158 C 154 176, 152 192, 138 220 C 128 242, 124 274, 122 308 L 322 308 C 316 254, 294 206, 260 184 C 246 174, 242 152, 244 134 C 268 120, 276 86, 264 56 C 252 32, 224 22, 188 22 Z"
                className="learn-anatomy-silhouette"
              />

              {/* Subtle Ear Contour (Natural Mask Ear-Loop Anchor at 224,108) */}
              <path
                d="M 222 97 C 231 97, 232 118, 222 120 C 218 120, 217 115, 219 110"
                className="learn-ear-contour"
              />

              {/* Lung Lobes + Organic Branching Bronchioles */}
              <g className="learn-lung-breathing">
                <path
                  d="M 198 188 C 166 190, 140 220, 138 260 C 138 282, 158 292, 182 288 C 198 286, 202 268, 202 238 Z"
                  fill="url(#lungLobeGrad)"
                  className="learn-lung-outline"
                />
                <path
                  d="M 222 188 C 254 190, 282 220, 284 260 C 284 282, 264 292, 240 288 C 224 286, 218 268, 218 238 Z"
                  fill="url(#lungLobeGrad)"
                  className="learn-lung-outline"
                />

                {/* Smooth Tapered Bronchial Tree (Rounded Organic Ends) */}
                <g className="learn-bronchiole-tree">
                  <path d="M 210 194 Q 186 212, 166 244" strokeWidth="7.5" />
                  <path d="M 184 216 Q 168 220, 156 232" strokeWidth="4" />
                  <path d="M 166 244 Q 156 254, 154 266" strokeWidth="3.2" />
                  <path d="M 168 242 Q 176 254, 182 262" strokeWidth="3.2" />

                  <path d="M 210 194 Q 234 212, 254 244" strokeWidth="7.5" />
                  <path d="M 236 216 Q 252 220, 264 232" strokeWidth="4" />
                  <path d="M 254 244 Q 264 254, 266 266" strokeWidth="3.2" />
                  <path d="M 252 242 Q 244 254, 238 262" strokeWidth="3.2" />
                </g>

                {/* Alveoli Grape Clusters at Bronchiole Tips */}
                <g className="learn-alveoli-cluster">
                  <circle cx="154" cy="236" r="5.5" />
                  <circle cx="153" cy="264" r="6.5" />
                  <circle cx="166" cy="256" r="6" />
                  <circle cx="182" cy="262" r="6" />
                  <circle cx="266" cy="236" r="5.5" />
                  <circle cx="267" cy="264" r="6.5" />
                  <circle cx="254" cy="256" r="6" />
                  <circle cx="238" cy="262" r="6" />
                </g>
              </g>

              {/* Smooth Upper Airway & Trachea */}
              <path
                d="M 114 98 Q 154 78, 200 88 Q 221 94, 220 128 L 220 196 L 200 196 L 200 128 Q 200 107, 182 103 Q 146 98, 114 109 Z"
                fill="url(#airwayGrad)"
                className="learn-airway-wall"
              />

              {/* Subtle Nasal Mucosa & Delicate Cilia */}
              <path
                d="M 122 94 Q 158 81, 194 89"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.32"
              />
              <g className="learn-cilia-group">
                <path d="M 136 91 Q 138 96, 136 99" />
                <path d="M 146 88 Q 148 93, 146 96" />
                <path d="M 156 86 Q 158 91, 156 94" />
                <path d="M 166 86 Q 168 91, 166 94" />
                <path d="M 176 87 Q 178 92, 176 95" />
              </g>

              {/* Trachea Cartilage Rings */}
              <g className="learn-trachea-rings">
                <line x1="202" y1="134" x2="218" y2="134" />
                <line x1="202" y1="146" x2="218" y2="146" />
                <line x1="202" y1="158" x2="218" y2="158" />
                <line x1="202" y1="170" x2="218" y2="170" />
                <line x1="202" y1="182" x2="218" y2="182" />
              </g>

              {/* Contoured Masks with Realistic Curved Ear-Loops */}
              {maskMode === 'surgical' && (
                <g>
                  <path
                    d="M 134 94 Q 180 86, 224 102"
                    className="learn-mask-loop"
                  />
                  <path
                    d="M 134 134 Q 182 130, 224 114"
                    className="learn-mask-loop"
                  />
                  <path
                    d="M 114 86 L 101 103 C 99 116, 106 132, 117 142 L 136 136 Q 131 114, 134 92 Z"
                    fill="url(#maskSurgicalGrad)"
                    className="learn-mask-surgical"
                  />
                  <path d="M 104 104 Q 118 102, 132 103" className="learn-mask-pleat" />
                  <path d="M 105 117 Q 118 115, 132 117" className="learn-mask-pleat" />
                  <path d="M 110 130 Q 121 128, 134 129" className="learn-mask-pleat" />
                </g>
              )}
              {maskMode === 'n95' && (
                <g>
                  <path
                    d="M 130 90 Q 182 78, 250 74"
                    className="learn-mask-loop-n95"
                  />
                  <path
                    d="M 130 135 Q 182 142, 246 146"
                    className="learn-mask-loop-n95"
                  />
                  <path
                    d="M 115 84 C 98 92, 92 106, 97 122 C 101 134, 110 142, 120 144 L 134 137 C 127 122, 127 102, 132 88 Z"
                    fill="url(#maskN95Grad)"
                    className="learn-mask-n95"
                  />
                  <path
                    d="M 114 87 C 102 96, 99 110, 104 124"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                </g>
              )}

              {/* Zoom Origin Ring on Right Lung & Connecting Tangent Lines */}
              <circle cx="254" cy="254" r="15" className="learn-zoom-origin" />
              <line x1="264" y1="242" x2="380" y2="174" className="learn-zoom-connector" />
              <line x1="264" y1="266" x2="404" y2="266" className="learn-zoom-connector" />

              {/* Circular Magnifying Lens: Alveolar Wall -> Capillary Bloodstream */}
              <g clipPath="url(#alveoliZoomClip)">
                <rect
                  x={MAG_CX - MAG_R}
                  y={MAG_CY - MAG_R}
                  width={MAG_R * 2}
                  height={MAG_R * 2}
                  className="learn-mag-air-bg"
                />
                {/* Alveolar air chamber wall */}
                <path
                  d={`M ${MAG_CX - MAG_R} ${MAG_CY + 14} Q ${MAG_CX} ${MAG_CY + 6}, ${MAG_CX + MAG_R} ${MAG_CY + 14} L ${MAG_CX + MAG_R} ${MAG_CY + MAG_R} L ${MAG_CX - MAG_R} ${MAG_CY + MAG_R} Z`}
                  className="learn-mag-blood-bg"
                />
                {/* Permeable Alveolar-Capillary Membrane */}
                <path
                  d={`M ${MAG_CX - MAG_R} ${MAG_CY + 14} Q ${MAG_CX} ${MAG_CY + 6}, ${MAG_CX + MAG_R} ${MAG_CY + 14}`}
                  className="learn-mag-membrane"
                />
                <text x={MAG_CX} y={MAG_CY - 42} textAnchor="middle" className="learn-mag-label">
                  ถุงลมปอด
                </text>
                <text x={MAG_CX} y={MAG_CY + 24} textAnchor="middle" className="learn-mag-label-blood">
                  หลอดเลือดฝอย
                </text>
              </g>
              <circle cx={MAG_CX} cy={MAG_CY} r={MAG_R} className="learn-magnifier-ring" />

              {/* Clean Numbered Callout Badges in Whitespace */}
              <text x="16" y="24" className="learn-svg-zone-label">อากาศภายนอก</text>

              {/* Callout 1: Nasal Filter */}
              <line x1="158" y1="42" x2="158" y2="82" className="learn-callout-leader" />
              <circle cx="94" cy="34" r="9" className="learn-callout-badge" />
              <text x="94" y="37.5" textAnchor="middle" className="learn-callout-num">1</text>
              <text x="108" y="38" className="learn-svg-zone-label">โพรงจมูก (ขนจมูกกรอง)</text>

              {/* Callout 2: Trachea */}
              <line x1="222" y1="152" x2="268" y2="152" className="learn-callout-leader" />
              <circle cx="282" cy="152" r="9" className="learn-callout-badge" />
              <text x="282" y="155.5" textAnchor="middle" className="learn-callout-num">2</text>
              <text x="296" y="156" className="learn-svg-zone-label">หลอดลม</text>

              {/* Callout 3: Magnified Alveoli -> Blood */}
              <circle cx="366" cy="112" r="9" className="learn-callout-badge" />
              <text x="366" y="115.5" textAnchor="middle" className="learn-callout-num">3</text>
              <text x="380" y="116" className="learn-svg-zone-label">ขยายดูถุงลม → เลือด</text>
              <text x="438" y="131" textAnchor="middle" className="learn-svg-sub-label">
                PM2.5 ซึมเข้ากระแสเลือดได้
              </text>
            </svg>

            <canvas ref={canvasRef} className="learn-stage-canvas" aria-hidden="true" />

            {/* Compact Live Impact HUD */}
            <div className="learn-stage-hud">
              <span className="learn-hud-chip">
                <span className="learn-dot-amber" /> PM10 ดักได้:{' '}
                <strong className="tabular-nums">
                  {maskMode === 'none' ? 'ติดด่านจมูก' : `หน้ากาก ${impactStats.pm10BlockedMask}%`}
                </strong>
              </span>
              <span className="learn-hud-chip">
                <span className="learn-dot-red" /> PM2.5 ถึงปอด:{' '}
                <strong className="tabular-nums">{impactStats.pm25ReachingLung}%</strong>
              </span>
            </div>
          </div>

          {maskMode !== 'none' && (
            <div className="learn-mask-note">
              <ShieldCheck size={14} style={{ flexShrink: 0, color: 'var(--accent-text)' }} />
              <span>
                {maskMode === 'surgical'
                  ? 'หน้ากากอนามัยดักฝุ่นหยาบ PM10 ได้ดี แต่ยังมีช่องว่างด้านข้างทำให้ PM2.5 เล็ดลอดเข้าปอดได้มาก'
                  : 'หน้ากาก N95 แนบสนิทกับใบหน้าและมีชั้นกรองไฟฟ้าสถิต ช่วยดักทั้ง PM10 และ PM2.5 ได้มากกว่า 95%'}
              </span>
            </div>
          )}
        </div>

        <div className="learn-explain-card">
          <h3 className="learn-explain-title">{active.headline}</h3>
          <p className="learn-explain-body">
            <Info size={15} className="learn-inline-icon" />
            {active.meaning}
          </p>

          <div className="learn-list-block">
            <h4>สาเหตุที่เป็นไปได้</h4>
            <ul>
              {active.causes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>

          <div className="learn-list-block learn-list-action">
            <h4>แนวทางรับมือที่แนะนำ</h4>
            <ul>
              {active.actions.map((a) => (
                <li key={a}>
                  <CheckCircle2 size={14} className="learn-check-icon" />
                  <span>{a}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
