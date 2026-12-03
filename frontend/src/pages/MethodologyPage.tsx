import { useMemo } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  Radio,
  Satellite,
  ShieldCheck,
} from 'lucide-react'
import { StatusBadge } from '../components/ui/StatusBadge'
import type { GroundSensorSite, SisaketDataset } from '../types/pm25'

interface MethodologyPageProps {
  dataset: SisaketDataset
  groundSensors: GroundSensorSite[]
  groundSource?: 'live-cmuccdc' | 'snapshot-fallback'
}

export function MethodologyPage({
  dataset,
  groundSensors,
  groundSource,
}: MethodologyPageProps) {
  const { coveredDistricts, uncoveredDistricts } = useMemo(() => {
    const countMap = new Map<number, number>()
    for (const s of groundSensors) {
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
  }, [dataset.amphoes, groundSensors])

  const dustBoyCount = groundSensors.filter((s) => s.network === 'DustBoy').length
  const air4ThaiCount = groundSensors.filter((s) => s.network === 'Air4Thai').length

  return (
    <main className="page-container page-container-narrow section-stack">
      <section className="simple-card">
        <h2 className="page-title" style={{ marginBottom: '6px' }}>
          ที่มา ความน่าเชื่อถือ และข้อจำกัดของข้อมูล PM2.5 จังหวัดศรีสะเกษ
        </h2>
        <p className="subtle-meta" style={{ margin: 0, lineHeight: 1.65 }}>
          หน้านี้สรุปแหล่งที่มาของข้อมูลในระบบอย่างตรงไปตรงมา เพื่อแยกแยะระหว่าง{' '}
          <strong>ค่าตรวจวัดจริงจากเครื่องวัดภาคพื้นดิน</strong> และ{' '}
          <strong>ค่าประมาณการเชิงพื้นที่จากแบบจำลองดาวเทียม</strong>
        </p>
      </section>

      {/* Compact Metric Strip */}
      <section className="metric-strip" aria-label="สรุปความครอบคลุมเครื่องวัด">
        <div className="metric-strip-item">
          <span className="metric-strip-label">ขอบเขตพื้นที่ทั้งหมด</span>
          <span className="metric-strip-value">
            {dataset.amphoes.length} อำเภอ / {dataset.tambons.length} ตำบล
          </span>
          <span className="metric-strip-meta">จังหวัดศรีสะเกษ</span>
        </div>
        <div className="metric-strip-item">
          <span className="metric-strip-label">สถานีมาตรฐาน (Air4Thai)</span>
          <span className="metric-strip-value" style={{ color: '#6d28d9' }}>
            {air4ThaiCount} สถานีหลัก
          </span>
          <span className="metric-strip-meta">อ.เมืองศรีสะเกษ</span>
        </div>
        <div className="metric-strip-item">
          <span className="metric-strip-label">เซนเซอร์ชุมชน (DustBoy)</span>
          <span className="metric-strip-value" style={{ color: 'var(--status-success)' }}>
            {dustBoyCount} จุดติดตั้ง
          </span>
          <span className="metric-strip-meta">
            {groundSource === 'live-cmuccdc' ? 'ข้อมูลสด CMUCCDC' : 'ข้อมูลบันทึกล่าสุด (สำรอง)'}
          </span>
        </div>
        <div className="metric-strip-item">
          <span className="metric-strip-label">อำเภอที่ยังไม่มีเครื่องวัด</span>
          <span className="metric-strip-value" style={{ color: 'var(--status-warning)' }}>
            {uncoveredDistricts.length} / {dataset.amphoes.length} อำเภอ
          </span>
          <span className="metric-strip-meta">ใช้ค่าประมาณการจากดาวเทียม</span>
        </div>
      </section>

      {/* Data Sources */}
      <section className="method-grid">
        <article className="simple-card">
          <div className="method-title-row">
            <Satellite size={18} style={{ color: 'var(--accent-primary)' }} />
            <h3>1. GISTDA (206 ตำบล)</h3>
          </div>
          <p className="method-text">
            เป็นค่าประมาณการเชิงพื้นที่จากภาพถ่ายดาวเทียม <strong>Himawari</strong> (Aerosol Optical Depth)
            ร่วมกับข้อมูลอุตุนิยมวิทยา และปรับเทียบกับสถานีกรมควบคุมมลพิษ
          </p>
          <ul className="method-list">
            <li>เห็นการกระจายตัวครบทุกตำบล แม้ในพื้นที่ไม่มีเครื่องวัด</li>
            <li>ความสอดคล้องกับสถานีภาคพื้นดินประมาณ ~80%</li>
          </ul>
        </article>

        <article className="simple-card">
          <div className="method-title-row">
            <Radio size={18} style={{ color: 'var(--status-success)' }} />
            <h3>2. Air4Thai & DustBoy</h3>
          </div>
          <p className="method-text">
            <strong>Air4Thai</strong> คือสถานีอ้างอิงภาครัฐ ส่วน <strong>DustBoy</strong>{' '}
            เป็นเครือข่ายเซนเซอร์ที่คัดกรองพิกัดเชิงพื้นที่ให้อยู่ในเขตจังหวัดศรีสะเกษเท่านั้น
          </p>
          <ul className="method-list">
            <li>ใช้เป็นหมุดอ้างอิงความครอบคลุมและจุดตรวจวัดภาคพื้นดินจริง</li>
          </ul>
        </article>

        <article className="simple-card">
          <div className="method-title-row">
            <Globe size={18} style={{ color: '#4f46e5' }} />
            <h3>3. Open-Meteo (CAMS)</h3>
          </div>
          <p className="method-text">
            แบบจำลองบรรยากาศระดับโลกของยุโรป ใช้สอบทานอิสระและคาดการณ์แนวโน้ม 24–48 ชั่วโมง
          </p>
          <ul className="method-list">
            <li>ขนาดกริดระดับภูมิภาค (~40 กม.) อาจต่ำกว่าจุดเผาเฉพาะพื้นที่เล็กๆ</li>
          </ul>
        </article>
      </section>

      {/* Covered vs Uncovered */}
      <section className="overview-top-grid" style={{ marginBottom: 0 }}>
        <div className="simple-card">
          <div className="method-title-row">
            <CheckCircle2 size={17} style={{ color: 'var(--status-success)' }} />
            <h3>อำเภอที่มีเครื่องวัดพื้นดิน ({coveredDistricts.length} อำเภอ)</h3>
          </div>
          <div className="pill-wrap">
            {coveredDistricts.map((a) => (
              <StatusBadge key={a.ap_idn} tone="success" dot={false}>
                อ.{a.ap_tn} ({a.sensorCount} จุด)
              </StatusBadge>
            ))}
          </div>
        </div>

        <div className="simple-card">
          <div className="method-title-row">
            <AlertTriangle size={17} style={{ color: 'var(--status-warning)' }} />
            <h3>อำเภอที่ยังไม่มีเครื่องวัด ({uncoveredDistricts.length} อำเภอ)</h3>
          </div>
          <p className="subtle-meta" style={{ margin: '0 0 8px' }}>
            อำเภอเหล่านี้ยังไม่มีสถานีภาคพื้นดินในทะเบียน จึงใช้ค่าประมาณการจากดาวเทียม GISTDA:
          </p>
          <div className="pill-wrap">
            {uncoveredDistricts.map((a) => (
              <StatusBadge key={a.ap_idn} tone="warning" dot={false}>
                อ.{a.ap_tn}
              </StatusBadge>
            ))}
          </div>
        </div>
      </section>

      {/* Limitations & Health */}
      <section className="overview-top-grid" style={{ marginBottom: 0 }}>
        <div className="simple-card">
          <div className="method-title-row">
            <Database size={17} style={{ color: 'var(--accent-primary)' }} />
            <h3>ข้อจำกัดสำคัญก่อนนำค่าไปใช้</h3>
          </div>
          <ul className="method-list">
            <li>
              <strong>เมฆหนาหรือฝนตก:</strong> อาจทำให้ค่าประมาณการจากดาวเทียมคลาดเคลื่อนชั่วคราว
            </li>
            <li>
              <strong>ควันเผาเฉพาะจุด:</strong> ควันใกล้พื้นดินอาจยังไม่สะท้อนในค่าเฉลี่ยดาวเทียมทันที
            </li>
            <li>
              <strong>การตีความทศนิยม:</strong> ควรดูระดับเกณฑ์และแนวโน้มร่วมกันมากกว่ายึดทศนิยมหลักเดียว
            </li>
          </ul>
        </div>

        <div className="simple-card">
          <div className="method-title-row">
            <ShieldCheck size={17} style={{ color: 'var(--status-success)' }} />
            <h3>ผลการตรวจสอบความสมบูรณ์รอบล่าสุด</h3>
          </div>
          <div className="schema-list tabular-nums">
            <div className="schema-row">
              <span className="schema-key">อำเภอที่ผ่านตรวจ</span>
              <span className="schema-desc">{dataset.health.validAmphoes} / 22 อำเภอ</span>
            </div>
            <div className="schema-row">
              <span className="schema-key">ตำบลที่ผ่านตรวจ</span>
              <span className="schema-desc">{dataset.health.validTambons} / 206 ตำบล</span>
            </div>
            <div className="schema-row">
              <span className="schema-key">ค่าผิดปกติที่ตัดออก</span>
              <span className="schema-desc">{dataset.health.invalidRecordsSkipped} รายการ</span>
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
      </section>
    </main>
  )
}
