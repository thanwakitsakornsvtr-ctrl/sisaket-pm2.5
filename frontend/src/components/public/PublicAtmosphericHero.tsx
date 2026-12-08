import {
  Briefcase,
  Check,
  Home,
  Info,
  Navigation2,
  Share2,
  Thermometer,
  Wind,
} from 'lucide-react'
import type { AqiLevelKey, PublicAreaPayload } from '../../types/pm25'

interface PublicAtmosphericHeroProps {
  area: PublicAreaPayload
  areaHeading: string
  isHomePinned: boolean
  isWorkPinned: boolean
  copiedSummary: boolean
  onSavePin: (slot: 'home' | 'work') => void
  onCopySummary: () => void
}

const VIBE_HEADLINES: Record<AqiLevelKey, string> = {
  'very-good': 'อากาศโปร่งใสมาก เหมาะกับวิ่ง ปั่นจักรยาน และนั่งชิลล์กลางแจ้ง',
  good: 'อากาศสดชื่นกำลังดี ทำกิจกรรมกลางแจ้งได้สบายตลอดวัน',
  moderate: 'เริ่มมีฝุ่นบางๆ เช็กช่วงเวลาสีเขียวด้านล่างก่อนออกกำลังกายหนัก',
  sensitive: 'ฝุ่นเริ่มสะสม พกหน้ากาก N95 และลดกิจกรรมกลางแจ้งช่วงบ่าย-ค่ำ',
  unhealthy: 'ค่าฝุ่นสูง! แนะนำอยู่ในอาคาร เปิดเครื่องฟอกอากาศ และสวม N95',
}

function formatWindCompassTh(deg: number | null | undefined): string {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) return ''
  const dirs = [
    'เหนือ',
    'ตะวันออกเฉียงเหนือ',
    'ตะวันออก',
    'ตะวันออกเฉียงใต้',
    'ใต้',
    'ตะวันตกเฉียงใต้',
    'ตะวันตก',
    'ตะวันตกเฉียงเหนือ',
  ]
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8
  return dirs[idx]
}

export function PublicAtmosphericHero({
  area,
  areaHeading,
  isHomePinned,
  isWorkPinned,
  copiedSummary,
  onSavePin,
  onCopySummary,
}: PublicAtmosphericHeroProps) {
  const { levelKey, labelTh } = area.guidance
  const radius = 72
  const circumference = 2 * Math.PI * radius
  // Normalize PM2.5 onto a visual 0..100 scale with a minimum visible 8% arc
  const arcFraction = Math.max(0.08, Math.min(1, area.pm25 / 100))
  const dashOffset = circumference * (1 - arcFraction)
  const windDirLabel = formatWindCompassTh(area.windDirectionDeg)

  return (
    <section
      className={`weather-stage weather-stage-${levelKey}`}
      aria-label={`สภาพอากาศและค่าฝุ่น PM2.5 ${areaHeading}`}
    >
      {/* Pure SVG Atmospheric Sky & Horizon Backdrop (WCAG safe + prefers-reduced-motion safe) */}
      <svg
        className="weather-scene-svg"
        viewBox="0 0 1200 420"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="skySunGlow" cx="76%" cy="22%" r="48%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0.08)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
        </defs>
        <rect width="1200" height="420" fill="url(#skySunGlow)" />

        <g className="weather-cloud-drift">
          <ellipse cx="220" cy="96" rx="150" ry="34" fill="rgba(255,255,255,0.12)" />
          <ellipse cx="290" cy="84" rx="110" ry="28" fill="rgba(255,255,255,0.14)" />
          <ellipse cx="880" cy="118" rx="190" ry="36" fill="rgba(255,255,255,0.10)" />
        </g>

        <path
          d="M0 330 Q 180 250 380 305 T 790 285 T 1200 320 L 1200 420 L 0 420 Z"
          className="weather-hill-back"
        />
        <path
          d="M0 365 Q 240 310 510 355 T 960 335 T 1200 365 L 1200 420 L 0 420 Z"
          className="weather-hill-front"
        />
      </svg>

      <div className="weather-stage-content">
        {/* Top Stage Header */}
        <div className="weather-stage-top">
          <div>
            <div className="weather-stage-badges">
              <span className="weather-mood-pill">ระดับ{labelTh}</span>
              <span className="weather-time-pill tabular-nums">
                อัปเดต {area.recordedAt ? area.recordedAt.slice(11, 16) + ' น.' : 'ล่าสุด'}
              </span>
            </div>
            <h2 className="weather-area-title">{areaHeading}</h2>
          </div>

          <div className="weather-action-pills">
            {area.level !== 'province' && (
              <>
                <button
                  type="button"
                  className="weather-glass-pill"
                  onClick={() => onSavePin('home')}
                >
                  <Home size={13} />
                  {isHomePinned ? 'ปักบ้านแล้ว' : 'ปักหมุดบ้าน'}
                </button>
                <button
                  type="button"
                  className="weather-glass-pill"
                  onClick={() => onSavePin('work')}
                >
                  <Briefcase size={13} />
                  {isWorkPinned ? 'ปักที่ทำงานแล้ว' : 'ปักหมุดที่ทำงาน'}
                </button>
              </>
            )}

            <button
              type="button"
              className="weather-glass-pill"
              onClick={onCopySummary}
            >
              {copiedSummary ? <Check size={13} /> : <Share2 size={13} />}
              {copiedSummary ? 'คัดลอกแล้ว' : 'แชร์สรุป'}
            </button>
          </div>
        </div>

        {/* Hybrid Core: Circular Mood Dial (Screen 3) + Floating HUD Telemetry (Screen 2) */}
        <div className="weather-hybrid-body">
          <div className="weather-dial-wrap">
            <svg
              className="weather-dial-svg"
              viewBox="0 0 180 180"
              aria-hidden="true"
            >
              <circle
                cx="90"
                cy="90"
                r={radius}
                className="weather-dial-track"
              />
              <circle
                cx="90"
                cy="90"
                r={radius}
                className="weather-dial-arc"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="weather-dial-center">
              <span className="weather-dial-kicker">PM2.5</span>
              <strong className="weather-dial-value tabular-nums">
                {area.pm25.toFixed(1)}
              </strong>
              <span className="weather-dial-unit">µg/m³</span>
            </div>
          </div>

          <div className="weather-hud-panel">
            <p className="weather-hud-headline">
              {VIBE_HEADLINES[levelKey] ??
                `ค่าฝุ่น PM2.5 ปัจจุบัน ${area.pm25.toFixed(1)} µg/m³`}
            </p>

            <div className="weather-hud-grid">
              <div className="weather-hud-cell">
                <span className="weather-hud-label">เฉลี่ย 24 ชม.</span>
                <strong className="weather-hud-val tabular-nums">
                  {area.pm25Avg24h.toFixed(1)} µg/m³
                </strong>
              </div>

              <div className="weather-hud-cell">
                <span className="weather-hud-label">ลม &amp; ทิศทาง</span>
                <strong className="weather-hud-val tabular-nums">
                  <Wind size={14} aria-hidden="true" />
                  {area.avgWindSpeedKmh !== null && area.avgWindSpeedKmh !== undefined
                    ? `${area.avgWindSpeedKmh} km/h`
                    : '—'}
                  {area.windDirectionDeg !== null &&
                    area.windDirectionDeg !== undefined && (
                      <Navigation2
                        size={13}
                        aria-label={`ทิศ${windDirLabel}`}
                        style={{
                          transform: `rotate(${area.windDirectionDeg}deg)`,
                          flexShrink: 0,
                        }}
                      />
                    )}
                </strong>
                {windDirLabel && (
                  <span className="weather-hud-sub">ทิศ{windDirLabel}</span>
                )}
              </div>

              <div className="weather-hud-cell">
                <span className="weather-hud-label">อุณหภูมิ</span>
                <strong className="weather-hud-val tabular-nums">
                  <Thermometer size={14} aria-hidden="true" />
                  {area.temperatureC !== null && area.temperatureC !== undefined
                    ? `${area.temperatureC.toFixed(1)} °C`
                    : '—'}
                </strong>
              </div>

              <div className="weather-hud-cell">
                <span className="weather-hud-label">แหล่งตรวจวัด</span>
                <strong className="weather-hud-val">
                  {area.hasGroundSensor
                    ? `จุดวัด ${area.groundSensorCount} แห่ง`
                    : 'ดาวเทียม (ฤดูฝุ่น ~80%)'}
                </strong>
              </div>
            </div>

            <div className="weather-trust-strip">
              <Info size={14} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
              <span>{area.trustNote}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
