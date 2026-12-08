import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Flame,
  Globe,
  ListFilter,
  MapPin,
  Radio,
  RefreshCw,
  Satellite,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { AodModelDiagram } from '../components/methodology/AodModelDiagram'
import { SensorCoverageDrawer } from '../components/methodology/SensorCoverageDrawer'
import { StatusBadge } from '../components/ui/StatusBadge'
import type { AppPage } from '../utils/urlState'
import { AQI_LEVELS, buildCitizenGuidance, getAqiLevel } from '../utils/aqi'
import type {
  DustBoyStationReading,
  GroundComparisonPayload,
  GroundSensorSite,
  OpenMeteoComparison,
  PublicGroupAdvice,
  SisaketDataset,
  UserRole,
  WindVector,
} from '../types/pm25'

interface MethodologyPageProps {
  dataset: SisaketDataset
  groundSensors: GroundSensorSite[]
  groundSource?: 'live-cmuccdc' | 'snapshot-fallback'
  groundComparison?: GroundComparisonPayload | null
  openMeteo?: OpenMeteoComparison | null
  openMeteoLoading?: boolean
  windVectors?: WindVector[]
  hotspotSummary?: {
    configured: boolean
    source: string
    bbox: string
    recentCount: number
  }
  guidanceOverride?: PublicGroupAdvice[]
  userRole?: UserRole | null
  onNavigate?: (page: AppPage) => void
  onRefreshPublic?: () => void
}

const GUIDANCE_TONE_MAP: Record<
  PublicGroupAdvice['level'],
  { tone: 'success' | 'warning' | 'danger'; label: string }
> = {
  safe: { tone: 'success', label: 'ปกติ' },
  caution: { tone: 'warning', label: 'เฝ้าระวัง' },
  alert: { tone: 'danger', label: 'เลี่ยงกลางแจ้ง' },
}

export function MethodologyPage({
  dataset,
  groundSensors,
  groundSource,
  groundComparison,
  openMeteo = null,
  openMeteoLoading = false,
  windVectors = [],
  hotspotSummary,
  guidanceOverride,
  userRole = null,
  onNavigate,
  onRefreshPublic,
}: MethodologyPageProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Normalize DustBoy stations from backend groundComparison first, fallback to frontend groundSensors
  const dustboyStations: DustBoyStationReading[] = useMemo(() => {
    if (groundComparison?.dustboy.stations.length) {
      return groundComparison.dustboy.stations
    }
    return groundSensors
      .filter((s) => s.network === 'DustBoy')
      .map((s) => ({
        id: s.id,
        stationId: s.id.replace(/^dustboy-/, ''),
        nameTh: s.nameTh,
        lat: s.lat,
        lng: s.lng,
        active: s.active,
        amphoeCode: s.amphoeCode,
        amphoeNameTh: s.amphoeNameTh,
        tambonCode: s.tambonCode,
        tambonNameTh: s.tambonNameTh,
        pm25: null,
        pm10: null,
        aqi: null,
        recordedAt: null,
        readingSource: 'registry-only',
      }))
  }, [groundComparison, groundSensors])

  const air4thai = groundComparison?.air4thai ?? null
  const dustboyApiKeyConfigured = groundComparison?.dustboy.apiKeyConfigured ?? false
  const dustboyActiveCount = dustboyStations.filter((s) => s.active).length
  const dustboyLiveCount = dustboyStations.filter((s) => s.pm25 !== null).length

  const { coveredDistricts, uncoveredDistricts } = useMemo(() => {
    const countMap = new Map<number, number>()
    if (air4thai) {
      countMap.set(3301, (countMap.get(3301) ?? 0) + 1)
    } else if (groundSensors.some((s) => s.network === 'Air4Thai')) {
      countMap.set(3301, (countMap.get(3301) ?? 0) + 1)
    }
    for (const s of dustboyStations) {
      if (s.amphoeCode) {
        countMap.set(s.amphoeCode, (countMap.get(s.amphoeCode) ?? 0) + 1)
      }
    }

    const covered = dataset.amphoes
      .filter((a) => (countMap.get(a.ap_idn) ?? 0) > 0)
      .map((a) => ({ ...a, sensorCount: countMap.get(a.ap_idn) ?? 0 }))
      .sort((a, b) => b.sensorCount - a.sensorCount)

    const uncovered = dataset.amphoes
      .filter((a) => (countMap.get(a.ap_idn) ?? 0) === 0)
      .sort((a, b) => a.ap_tn.localeCompare(b.ap_tn, 'th'))

    return { coveredDistricts: covered, uncoveredDistricts: uncovered }
  }, [air4thai, dataset.amphoes, dustboyStations, groundSensors])

  const weatherSummary = useMemo(() => {
    if (windVectors.length === 0) {
      return { avgWindKmh: null, windDirectionDeg: null, avgTempC: null }
    }
    const avgWindKmh =
      windVectors.reduce((sum, w) => sum + w.wind_speed_10m, 0) / windVectors.length
    const temps = windVectors
      .map((w) => w.temperature_2m)
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t))
    const avgTempC =
      temps.length > 0 ? temps.reduce((s, t) => s + t, 0) / temps.length : null
    const capitalWind =
      windVectors.find((w) => w.amphoe_code === '3301') ?? windVectors[0]
    return {
      avgWindKmh,
      windDirectionDeg: capitalWind?.wind_direction_10m ?? null,
      avgTempC,
    }
  }, [windVectors])

  const amphoeMinMax = useMemo(() => {
    if (dataset.amphoes.length === 0) return null
    const sorted = [...dataset.amphoes].sort((a, b) => a.pm25 - b.pm25)
    return {
      min: sorted[0],
      max: sorted[sorted.length - 1],
    }
  }, [dataset.amphoes])

  const amphoePmMap = useMemo(
    () => new Map(dataset.amphoes.map((a) => [a.ap_tn, a.pm25])),
    [dataset.amphoes]
  )

  const provincePm = dataset.province.pm25
  const currentAqi = getAqiLevel(provincePm)
  const citizenGuidance = useMemo(
    () => guidanceOverride ?? buildCitizenGuidance(provincePm).groups,
    [guidanceOverride, provincePm]
  )

  const previewDustboy = useMemo(
    () => dustboyStations.slice(0, 4),
    [dustboyStations]
  )

  return (
    <main className="page-container page-container-narrow section-stack">
      {/* Top Executive Header */}
      <section className="simple-card pipeline-hero-card">
        <div className="pipeline-hero-top">
          <div>
            <span className="pipeline-kicker">END-TO-END DATA PIPELINE</span>
            <h2 className="page-title" style={{ margin: '4px 0 6px' }}>
              เส้นทางข้อมูล PM2.5 จังหวัดศรีสะเกษ ตั้งแต่ดาวเทียมถึงคำแนะนำสุขภาพ
            </h2>
            <p className="subtle-meta" style={{ margin: 0, lineHeight: 1.65 }}>
              แสดงที่มา พิกัดตรวจวัดจริง กลไกการผสานค่า <strong>AOD</strong> จากดาวเทียม{' '}
              <strong>GISTDA</strong> ร่วมกับตัวแปรอุตุนิยมวิทยาและสถานี{' '}
              <strong>กรมควบคุมมลพิษ (Air4Thai)</strong> ผ่านโมเดล AI จนถึงผลลัพธ์และแนวทางปฏิบัติตนของประชาชนแต่ละกลุ่ม
            </p>
          </div>
          {onRefreshPublic && (
            <button
              type="button"
              className="btn btn-sm pipeline-refresh-btn"
              onClick={onRefreshPublic}
              aria-label="อัปเดตข้อมูลล่าสุด"
            >
              <RefreshCw size={14} />
              <span>อัปเดตล่าสุด</span>
            </button>
          )}
        </div>
      </section>

      {/* Cross-Source Live Comparison Strip */}
      <section
        className="metric-strip"
        aria-label="เปรียบเทียบค่าล่าสุดข้ามแหล่งข้อมูล"
      >
        <div className="metric-strip-item">
          <span className="metric-strip-label">1. GISTDA (ดาวเทียม + AI)</span>
          <span
            className="metric-strip-value tabular-nums"
            style={{ color: currentAqi.color }}
          >
            {provincePm.toFixed(1)} µg/m³
          </span>
          <span className="metric-strip-meta tabular-nums">
            เฉลี่ยทั้งจังหวัด • 24 ชม. {dataset.province.pm25Avg24hr.toFixed(1)}
          </span>
        </div>

        <div className="metric-strip-item">
          <span className="metric-strip-label">2. Air4Thai 112t (คพ. จริง)</span>
          <span
            className="metric-strip-value tabular-nums"
            style={{ color: '#6d28d9' }}
          >
            {air4thai?.pm25 !== null && air4thai?.pm25 !== undefined
              ? `${air4thai.pm25.toFixed(1)} µg/m³`
              : '—'}
          </span>
          <span className="metric-strip-meta tabular-nums">
            {air4thai?.aqi !== null && air4thai?.aqi !== undefined
              ? `AQI ${air4thai.aqi} • ต.หนองครก`
              : air4thai?.note ?? 'กำลังเชื่อมสถานี คพ.'}
          </span>
        </div>

        <div className="metric-strip-item">
          <span className="metric-strip-label">3. DustBoy (CMUCCDC มช.)</span>
          <span
            className="metric-strip-value tabular-nums"
            style={{ color: 'var(--status-success)' }}
          >
            {dustboyLiveCount > 0
              ? `${dustboyLiveCount} จุดมีค่าสด`
              : `${dustboyActiveCount}/${dustboyStations.length} จุดออนไลน์`}
          </span>
          <span className="metric-strip-meta">
            {dustboyApiKeyConfigured
              ? 'ดึงค่าผ่าน CMUCCDC Open API'
              : 'ทะเบียนพิกัดสด (รอ Key รายหัววัด)'}
          </span>
        </div>

        <div className="metric-strip-item">
          <span className="metric-strip-label">4. Open-Meteo CAMS (~40 กม.)</span>
          <span
            className="metric-strip-value tabular-nums"
            style={{ color: '#0369a1' }}
          >
            {openMeteoLoading && !openMeteo
              ? '...'
              : openMeteo?.currentPm25 !== null &&
                  openMeteo?.currentPm25 !== undefined
                ? `${openMeteo.currentPm25.toFixed(1)} µg/m³`
                : '—'}
          </span>
          <span className="metric-strip-meta tabular-nums">
            {weatherSummary.avgWindKmh !== null
              ? `ลมเฉลี่ย ${weatherSummary.avgWindKmh.toFixed(1)} กม./ชม.`
              : 'แบบจำลองบรรยากาศยุโรป'}
          </span>
        </div>
      </section>

      {/* Vertical 5-Stage Data Pipeline */}
      <ol className="pipeline-track" aria-label="ขั้นตอนการทำงานของท่อข้อมูล">
        {/* STAGE 01: Multi-Source Data Ingestion */}
        <li className="pipeline-stage">
          <div className="pipeline-rail" aria-hidden="true">
            <span className="pipeline-step-badge">01</span>
            <span className="pipeline-connector" />
          </div>
          <section className="simple-card pipeline-card">
            <header className="pipeline-stage-head">
              <div>
                <span className="pipeline-stage-kicker">
                  STAGE 01 • DATA INGESTION & PROVENANCE
                </span>
                <h3>รวบรวมข้อมูลต้นทาง 4 แหล่งหลัก พร้อมพิกัดและสถานที่</h3>
              </div>
              <StatusBadge tone="info" dot={false}>
                4 แหล่งข้อมูลหลัก
              </StatusBadge>
            </header>

            <div className="pipeline-source-list">
              {/* Source 1: GISTDA */}
              <article className="pipeline-source-item">
                <div className="pipeline-source-head">
                  <div className="method-title-row" style={{ marginBottom: 0 }}>
                    <Satellite size={17} style={{ color: 'var(--accent-primary)' }} />
                    <h4>1. ดาวเทียม Himawari-8/9 — GISTDA (ระบบเช็คฝุ่น)</h4>
                  </div>
                  <StatusBadge
                    tone={dataset.source === 'live-gistda' ? 'success' : 'warning'}
                  >
                    {dataset.source === 'live-gistda' ? 'ข้อมูลสด GISTDA' : 'สำรอง'}
                  </StatusBadge>
                </div>
                <div className="pipeline-kv-grid tabular-nums">
                  <div>
                    <span>ขอบเขตพื้นที่:</span>{' '}
                    <strong>
                      จ.ศรีสะเกษ ({dataset.amphoes.length} อำเภอ / {dataset.tambons.length} ตำบล)
                    </strong>
                  </div>
                  <div>
                    <span>ค่าล่าสุดจังหวัด:</span>{' '}
                    <strong>
                      {provincePm.toFixed(1)} µg/m³{' '}
                      {amphoeMinMax &&
                        `(ต่ำสุด อ.${amphoeMinMax.min.ap_tn} ${amphoeMinMax.min.pm25.toFixed(1)} – สูงสุด อ.${amphoeMinMax.max.ap_tn} ${amphoeMinMax.max.pm25.toFixed(1)})`}
                    </strong>
                  </div>
                </div>
                <p className="pipeline-source-note">
                  วัดค่าการลดทอนแสงของละอองลอย (AOD) จากอวกาศแล้วประมาณค่ารายตำบล ทำให้เห็นพื้นที่ที่ไม่มีเครื่องวัดภาคพื้นดินครบ 100%
                </p>
              </article>

              {/* Source 2: Air4Thai PCD */}
              <article className="pipeline-source-item">
                <div className="pipeline-source-head">
                  <div className="method-title-row" style={{ marginBottom: 0 }}>
                    <Radio size={17} style={{ color: '#6d28d9' }} />
                    <h4>2. สถานีมาตรฐานกรมควบคุมมลพิษ (PCD / Air4Thai)</h4>
                  </div>
                  <StatusBadge
                    tone={
                      air4thai?.source === 'live-air4thai'
                        ? 'success'
                        : air4thai?.source === 'cached-db'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {air4thai?.source === 'live-air4thai'
                      ? 'ค่าจริงสด Air4Thai'
                      : air4thai?.source === 'cached-db'
                        ? 'ค่าบันทึก Air4Thai'
                        : 'อ้างอิงพิกัด'}
                  </StatusBadge>
                </div>
                <div className="pipeline-kv-grid tabular-nums">
                  <div>
                    <span>สถานที่ / พิกัด:</span>{' '}
                    <strong>
                      {air4thai?.nameTh ?? 'สถานีอุตุนิยมวิทยาศรีสะเกษ'} (รหัส{' '}
                      {air4thai?.stationId ?? '112t'})
                    </strong>{' '}
                    <code className="font-mono">
                      {air4thai
                        ? `${air4thai.lat.toFixed(4)}, ${air4thai.lng.toFixed(4)}`
                        : '15.0871, 104.3268'}
                    </code>
                  </div>
                  <div>
                    <span>ค่าตรวจวัดจริงล่าสุด:</span>{' '}
                    <strong>
                      {air4thai?.pm25 !== null && air4thai?.pm25 !== undefined
                        ? `PM2.5 ${air4thai.pm25.toFixed(1)} µg/m³ (AQI ${air4thai.aqi ?? '—'})`
                        : 'ไม่มีค่าสดชั่วคราว'}
                      {air4thai?.o3 !== null && air4thai?.o3 !== undefined
                        ? ` • O₃ ${air4thai.o3}`
                        : ''}
                      {air4thai?.no2 !== null && air4thai?.no2 !== undefined
                        ? ` • NO₂ ${air4thai.no2}`
                        : ''}
                    </strong>
                  </div>
                </div>
                <p className="pipeline-source-note">
                  ตั้งอยู่ที่ ต.หนองครก อ.เมืองศรีสะเกษ เป็นหมุดมาตรฐานภาครัฐ (Reference Station) ใช้สอบเทียบความแม่นยำกับแบบจำลองดาวเทียม
                </p>
              </article>

              {/* Source 3: DustBoy CMUCCDC */}
              <article className="pipeline-source-item">
                <div className="pipeline-source-head">
                  <div className="method-title-row" style={{ marginBottom: 0 }}>
                    <MapPin size={17} style={{ color: 'var(--status-success)' }} />
                    <h4>3. เครือข่ายเซนเซอร์ชุมชน DustBoy (CMUCCDC ม.เชียงใหม่)</h4>
                  </div>
                  <StatusBadge
                    tone={
                      dustboyLiveCount > 0 || groundSource === 'live-cmuccdc'
                        ? 'success'
                        : 'info'
                    }
                  >
                    {dustboyStations.length} จุดในศรีสะเกษ
                  </StatusBadge>
                </div>
                <div className="pipeline-kv-grid tabular-nums">
                  <div>
                    <span>จุดติดตั้งที่ตรวจพบ:</span>{' '}
                    <strong>
                      {dustboyStations.length} สถานี ({dustboyActiveCount} ออนไลน์) ครอบคลุม{' '}
                      {coveredDistricts.length}/{dataset.amphoes.length} อำเภอ
                    </strong>
                  </div>
                  <div>
                    <span>สถานะค่าหัววัด:</span>{' '}
                    <strong>
                      {dustboyLiveCount > 0
                        ? `มีค่า PM2.5 สด ${dustboyLiveCount} จุด`
                        : 'เชื่อมต่อพิกัด-สถานะสด (รอ CMUCCDC_API_KEY สำหรับค่า PM2.5 รายหัววัด)'}
                    </strong>
                  </div>
                </div>
                <p className="pipeline-source-note">
                  ตัวอย่างจุดติดตั้ง: สสจ.ศรีสะเกษ (15.0948, 104.3377), รพ.ราษีไศล (15.3418, 104.1523), สสอ.ห้วยทับทัน (15.0506, 104.0251) — คัดกรองด้วย Point-in-Polygon ให้อยู่ในเขตจังหวัดศรีสะเกษเท่านั้น
                </p>
              </article>

              {/* Source 4: Open-Meteo */}
              <article className="pipeline-source-item">
                <div className="pipeline-source-head">
                  <div className="method-title-row" style={{ marginBottom: 0 }}>
                    <Globe size={17} style={{ color: '#0369a1' }} />
                    <h4>4. แบบจำลองบรรยากาศระดับโลก Open-Meteo (CAMS + Weather)</h4>
                  </div>
                  <StatusBadge tone={openMeteo ? 'success' : 'warning'}>
                    {openMeteo ? 'ออนไลน์ (CAMS + ลม 22 อำเภอ)' : 'กำลังรอผล'}
                  </StatusBadge>
                </div>
                <div className="pipeline-kv-grid tabular-nums">
                  <div>
                    <span>พิกัดจุดอ้างอิงกลางจังหวัด:</span>{' '}
                    <code className="font-mono">
                      {openMeteo
                        ? `${openMeteo.latitude.toFixed(2)}, ${openMeteo.longitude.toFixed(2)}`
                        : '15.05, 104.33'}
                    </code>{' '}
                    <span>(กริด ~40 กม. + 22 จุดศูนย์กลางอำเภอ)</span>
                  </div>
                  <div>
                    <span>ค่าแบบจำลอง & อากาศ:</span>{' '}
                    <strong>
                      CAMS PM2.5{' '}
                      {openMeteo?.currentPm25 !== null &&
                      openMeteo?.currentPm25 !== undefined
                        ? `${openMeteo.currentPm25.toFixed(1)} µg/m³`
                        : '—'}
                      {weatherSummary.avgWindKmh !== null
                        ? ` • ลม ${weatherSummary.avgWindKmh.toFixed(1)} กม./ชม.`
                        : ''}
                      {weatherSummary.avgTempC !== null
                        ? ` • อุณหภูมิ ${weatherSummary.avgTempC.toFixed(1)}°C`
                        : ''}
                    </strong>
                  </div>
                </div>
                <p className="pipeline-source-note">
                  ใช้สอบทานแนวโน้มอิสระ, พยากรณ์ 24–48 ชั่วโมงล่วงหน้า และดูความเร็ว-ทิศทางลมรายอำเภอว่าพัดพาหรือกักเก็บฝุ่น
                  {hotspotSummary && (
                    <>
                      {' '}
                      • <Flame size={12} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
                      จุดความร้อน NASA FIRMS:{' '}
                      {hotspotSummary.configured
                        ? `เปิดใช้งานแล้ว (${hotspotSummary.recentCount} จุดในขอบเขต)`
                        : 'เตรียมระบบพร้อม (รอตั้งค่า MAP_KEY)'}
                    </>
                  )}
                </p>
              </article>
            </div>
          </section>
        </li>

        {/* STAGE 02: Physics & AI Model */}
        <li className="pipeline-stage">
          <div className="pipeline-rail" aria-hidden="true">
            <span className="pipeline-step-badge">02</span>
            <span className="pipeline-connector" />
          </div>
          <section className="simple-card pipeline-card">
            <header className="pipeline-stage-head">
              <div>
                <span className="pipeline-stage-kicker">
                  STAGE 02 • AOD PHYSICS & AI CALIBRATION
                </span>
                <h3>ทำไมต้องนำค่า AOD มารวมกับข้อมูลกรมอุตุฯ และผ่านโมเดล AI?</h3>
              </div>
              <Cpu size={18} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            </header>

            <AodModelDiagram
              avgWindKmh={weatherSummary.avgWindKmh}
              windDirectionDeg={weatherSummary.windDirectionDeg}
              avgTempC={weatherSummary.avgTempC}
              gistdaPm25={provincePm}
              air4thaiPm25={air4thai?.pm25 ?? null}
              camsPm25={openMeteo?.currentPm25 ?? null}
            />
          </section>
        </li>

        {/* STAGE 03: Spatial Filtering & Quality Gate */}
        <li className="pipeline-stage">
          <div className="pipeline-rail" aria-hidden="true">
            <span className="pipeline-step-badge">03</span>
            <span className="pipeline-connector" />
          </div>
          <section className="simple-card pipeline-card">
            <header className="pipeline-stage-head">
              <div>
                <span className="pipeline-stage-kicker">
                  STAGE 03 • VALIDATION & QUALITY GATE
                </span>
                <h3>การคัดกรองพิกัดเชิงพื้นที่และตรวจความสมบูรณ์ในระบบ</h3>
              </div>
              <ShieldCheck size={18} style={{ color: 'var(--status-success)' }} aria-hidden="true" />
            </header>

            <div className="pipeline-gate-grid">
              <div className="pipeline-gate-box">
                <div className="method-title-row">
                  <Database size={16} style={{ color: 'var(--accent-primary)' }} />
                  <h4>เกณฑ์คัดกรองและ Fail-Safe</h4>
                </div>
                <ul className="method-list">
                  <li>
                    <strong>Point-in-Polygon:</strong> ตรวจพิกัด DustBoy และ Air4Thai กับขอบเขต GeoJSON ศรีสะเกษ เพื่อตัดจุดที่ชื่อตำบลซ้ำจังหวัดอื่น
                  </li>
                  <li>
                    <strong>Sanity Check:</strong> ตัดค่าติดลบ, ค่า NaN หรือค่า Sentinel (<code>-999</code>) ออกก่อนคำนวณและบันทึก SQLite
                  </li>
                  <li>
                    <strong>Graceful Fallback:</strong> หาก API ภายนอกล่ม ระบบสลับไปใช้ Snapshot/ฐานข้อมูลล่าสุดพร้อมแจ้งป้ายสถานะอย่างชัดเจน
                  </li>
                </ul>
              </div>

              <div className="pipeline-gate-box">
                <div className="method-title-row">
                  <Activity size={16} style={{ color: 'var(--status-success)' }} />
                  <h4>ผลตรวจความสมบูรณ์รอบล่าสุด</h4>
                </div>
                <div className="schema-list tabular-nums">
                  <div className="schema-row">
                    <span className="schema-key">อำเภอที่ผ่านตรวจ</span>
                    <span className="schema-desc">
                      {dataset.health.validAmphoes} / 22 อำเภอ
                    </span>
                  </div>
                  <div className="schema-row">
                    <span className="schema-key">ตำบลที่ผ่านตรวจ</span>
                    <span className="schema-desc">
                      {dataset.health.validTambons} / 206 ตำบล
                    </span>
                  </div>
                  <div className="schema-row">
                    <span className="schema-key">ค่าผิดปกติที่ตัดออก</span>
                    <span className="schema-desc">
                      {dataset.health.invalidRecordsSkipped} รายการ
                    </span>
                  </div>
                  <div className="schema-row">
                    <span className="schema-key">อายุข้อมูลล่าสุด</span>
                    <span className="schema-desc">
                      {dataset.health.dataAgeMinutes} นาที (
                      {dataset.health.isStale ? 'ไม่อัปเดตเกิน 2 ชม.' : 'ปกติ'})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </li>

        {/* STAGE 04: Ground Coverage & Cross-Verification */}
        <li className="pipeline-stage">
          <div className="pipeline-rail" aria-hidden="true">
            <span className="pipeline-step-badge">04</span>
            <span className="pipeline-connector" />
          </div>
          <section className="simple-card pipeline-card">
            <header className="pipeline-stage-head">
              <div>
                <span className="pipeline-stage-kicker">
                  STAGE 04 • GROUND COVERAGE & COORDINATES
                </span>
                <h3>เปรียบเทียบพื้นที่ที่มีเครื่องวัดจริงกับพื้นที่ประมาณการจากดาวเทียม</h3>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setDrawerOpen(true)}
              >
                <ListFilter size={14} />
                <span>ดูพิกัดทั้งหมด ({(air4thai ? 1 : 0) + dustboyStations.length} จุด)</span>
              </button>
            </header>

            <div className="coverage-summary-row">
              <div className="coverage-chip-box">
                <CheckCircle2 size={16} style={{ color: 'var(--status-success)' }} />
                <span>
                  มีจุดตรวจวัดภาคพื้นดิน <strong>{coveredDistricts.length} อำเภอ</strong>{' '}
                  (Air4Thai 1 + DustBoy {dustboyStations.length} จุด)
                </span>
              </div>
              <div className="coverage-chip-box">
                <AlertTriangle size={16} style={{ color: 'var(--status-warning)' }} />
                <span>
                  ยังไม่มีเครื่องวัด <strong>{uncoveredDistricts.length} อำเภอ</strong>{' '}
                  (อ้างอิงค่าดาวเทียม GISTDA เป็นหลัก)
                </span>
              </div>
            </div>

            <div className="pipeline-table-wrap">
              <table className="pipeline-table tabular-nums">
                <thead>
                  <tr>
                    <th>เครือข่าย</th>
                    <th>สถานที่ / สถานีตัวอย่าง</th>
                    <th>อำเภอ / ตำบล</th>
                    <th>พิกัด (Lat, Lng)</th>
                    <th>ค่าจริง vs GISTDA อำเภอ</th>
                  </tr>
                </thead>
                <tbody>
                  {air4thai && (
                    <tr>
                      <td>
                        <StatusBadge tone="info" dot={false}>
                          Air4Thai ({air4thai.stationId})
                        </StatusBadge>
                      </td>
                      <td>{air4thai.nameTh}</td>
                      <td>
                        ต.{air4thai.tambonNameTh} อ.{air4thai.amphoeNameTh}
                      </td>
                      <td className="font-mono">
                        {air4thai.lat.toFixed(4)}, {air4thai.lng.toFixed(4)}
                      </td>
                      <td>
                        {air4thai.pm25 !== null ? (
                          <strong>
                            {air4thai.pm25.toFixed(1)} µg/m³
                          </strong>
                        ) : (
                          <span>—</span>
                        )}
                        {amphoePmMap.get(air4thai.amphoeNameTh) !== undefined && (
                          <span className="subtle-meta">
                            {' '}
                            / GISTDA {amphoePmMap.get(air4thai.amphoeNameTh)!.toFixed(1)}
                          </span>
                        )}
                      </td>
                    </tr>
                  )}
                  {previewDustboy.map((st) => {
                    const gPm = st.amphoeNameTh
                      ? amphoePmMap.get(st.amphoeNameTh)
                      : undefined
                    return (
                      <tr key={st.id}>
                        <td>
                          <StatusBadge
                            tone={st.active ? 'success' : 'neutral'}
                            dot={false}
                          >
                            DustBoy #{st.stationId}
                          </StatusBadge>
                        </td>
                        <td>{st.nameTh}</td>
                        <td>
                          {st.tambonNameTh ? `ต.${st.tambonNameTh} ` : ''}
                          {st.amphoeNameTh ? `อ.${st.amphoeNameTh}` : '—'}
                        </td>
                        <td className="font-mono">
                          {st.lat.toFixed(4)}, {st.lng.toFixed(4)}
                        </td>
                        <td>
                          {st.pm25 !== null ? (
                            <strong>{st.pm25.toFixed(1)} µg/m³</strong>
                          ) : (
                            <span className="subtle-meta">
                              {st.active ? 'ออนไลน์' : 'ออฟไลน์'}
                            </span>
                          )}
                          {gPm !== undefined && (
                            <span className="subtle-meta">
                              {' '}
                              / GISTDA {gPm.toFixed(1)}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </li>

        {/* STAGE 05: Final Output -> Status & 5-Group Guidance */}
        <li className="pipeline-stage pipeline-stage-last">
          <div className="pipeline-rail" aria-hidden="true">
            <span className="pipeline-step-badge is-final">05</span>
          </div>
          <section className="simple-card pipeline-card">
            <header className="pipeline-stage-head">
              <div>
                <span className="pipeline-stage-kicker">
                  STAGE 05 • DECISION OUTPUT & CITIZEN GUIDANCE
                </span>
                <h3>สรุปสถานการณ์ปัจจุบันและแนวทางปฏิบัติตนแยกตามประเภทบุคคล</h3>
              </div>
              <Users size={18} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            </header>

            {/* Current Value & Level Banner */}
            <div
              className="pipeline-outcome-banner"
              style={{
                borderColor: currentAqi.borderColor,
                background: currentAqi.badgeBg,
              }}
            >
              <div>
                <span className="subtle-meta" style={{ display: 'block' }}>
                  ค่า PM2.5 เฉลี่ยจังหวัดศรีสะเกษปัจจุบัน (GISTDA)
                </span>
                <div className="pipeline-outcome-value tabular-nums">
                  <strong style={{ color: currentAqi.color }}>
                    {provincePm.toFixed(1)} µg/m³
                  </strong>
                  <span
                    className="aqi-level-pill"
                    style={{
                      background: currentAqi.color,
                      color: '#ffffff',
                    }}
                  >
                    สถานะ: {currentAqi.labelTh}
                  </span>
                </div>
                <p className="subtle-meta" style={{ margin: '4px 0 0' }}>
                  {currentAqi.adviceTh}
                  {air4thai?.pm25 !== null &&
                    air4thai?.pm25 !== undefined &&
                    ` • สถานี Air4Thai อ.เมือง วัดได้ ${air4thai.pm25.toFixed(1)} µg/m³ (${getAqiLevel(air4thai.pm25).labelTh})`}
                </p>
              </div>
            </div>

            {/* 5-Level Threshold Reference */}
            <div className="aqi-scale-strip" aria-label="เกณฑ์คุณภาพอากาศ 5 ระดับมาตรฐานไทย">
              {AQI_LEVELS.map((lvl) => {
                const isCurrent = lvl.key === currentAqi.key
                return (
                  <div
                    key={lvl.key}
                    className={`aqi-scale-item ${isCurrent ? 'is-active' : ''}`}
                    style={
                      isCurrent
                        ? {
                            borderColor: lvl.color,
                            background: lvl.badgeBg,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="aqi-scale-dot"
                      style={{ background: lvl.fillColor }}
                      aria-hidden="true"
                    />
                    <strong className="tabular-nums">{lvl.rangeText}</strong>
                    <span>{lvl.labelTh}</span>
                  </div>
                )
              })}
            </div>

            {/* 5 Citizen Groups Guidance */}
            <div className="pipeline-guidance-list">
              {citizenGuidance.map((item) => {
                const meta = GUIDANCE_TONE_MAP[item.level]
                return (
                  <div key={item.group} className="pipeline-guidance-row">
                    <div className="pipeline-guidance-group">
                      <strong>{item.group}</strong>
                      <StatusBadge tone={meta.tone} dot={false}>
                        {meta.label}
                      </StatusBadge>
                    </div>
                    <p className="pipeline-guidance-action">{item.action}</p>
                  </div>
                )
              })}
            </div>

            {/* Limitations Note */}
            <p className="subtle-meta" style={{ margin: '14px 0 0', lineHeight: 1.6 }}>
              <strong>ข้อควรระวังในการตีความ:</strong> เมฆหนาหรือความชื้นสูงอาจทำให้ค่าดาวเทียมคลาดเคลื่อนชั่วคราว และควันเผาไหม้เฉพาะจุดระดับพื้นดินอาจยังไม่สะท้อนในกริดดาวเทียมทันที จึงควรดูควบคู่กับค่าสถานี Air4Thai (112t) และแนวโน้ม 24 ชม.
            </p>

            {/* Next Logical Actions */}
            {onNavigate && (
              <div className="pipeline-actions-footer">
                {userRole ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onNavigate('map')}
                    >
                      เปิดแผนที่ลมและจุดตรวจวัด
                      <ArrowRight size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onNavigate('overview')}
                    >
                      ดูอันดับ 22 อำเภอ / 206 ตำบล
                    </button>
                    {userRole === 'admin' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onNavigate('json')}
                      >
                        ตรวจสอบ Raw JSON
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('public')}
                  >
                    กลับไปเช็กค่าฝุ่นตามพื้นที่ของคุณ
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            )}
          </section>
        </li>
      </ol>

      <SensorCoverageDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        air4thai={air4thai}
        dustboyStations={dustboyStations}
        dustboyApiKeyConfigured={dustboyApiKeyConfigured}
        amphoes={dataset.amphoes}
        coveredDistricts={coveredDistricts}
        uncoveredDistricts={uncoveredDistricts}
      />
    </main>
  )
}
