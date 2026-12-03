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
    <main className="page-container" style={{ maxWidth: '1120px' }}>
      <section className="simple-card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.3rem' }}>
          ที่มา ความน่าเชื่อถือ และข้อจำกัดของข้อมูล PM2.5 จังหวัดศรีสะเกษ
        </h2>
        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          หน้านี้จัดทำขึ้นเพื่ออธิบายอย่างตรงไปตรงมาว่าตัวเลข PM2.5 ในระบบมาจากไหน แหล่งใดเป็น{' '}
          <strong>ค่าตรวจวัดจริงจากเซนเซอร์ภาคพื้นดิน</strong> และแหล่งใดเป็น{' '}
          <strong>ค่าประมาณการจากแบบจำลองดาวเทียม</strong> เพื่อป้องกันการตีความข้อมูลคลาดเคลื่อน
        </p>
      </section>

      {/* 1. Coverage Stats in Sisaket */}
      <section className="extremes-grid" style={{ marginBottom: '1rem' }}>
        <div className="simple-card">
          <div className="mini-stat-label">ขอบเขตพื้นที่ทั้งหมด</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>
            22 อำเภอ / 206 ตำบล
          </div>
          <div className="subtle-meta">จังหวัดศรีสะเกษ (รหัส 33)</div>
        </div>
        <div className="simple-card">
          <div className="mini-stat-label">สถานีมาตรฐานภาครัฐ (Air4Thai)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#6d28d9' }}>
            {air4ThaiCount} สถานีหลัก
          </div>
          <div className="subtle-meta">สถานีอุตุนิยมวิทยาศรีสะเกษ อ.เมืองฯ</div>
        </div>
        <div className="simple-card">
          <div className="mini-stat-label">เซนเซอร์ชุมชน (DustBoy)</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f766e' }}>
            {dustBoyCount} จุดติดตั้ง
          </div>
          <div className="subtle-meta">
            แหล่งข้อมูล: {groundSource === 'live-cmuccdc' ? 'CMUCCDC Live' : 'Snapshot'}
          </div>
        </div>
        <div className="simple-card">
          <div className="mini-stat-label">อำเภอที่ยังไม่มีเซนเซอร์พื้นดิน</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#b45309' }}>
            {uncoveredDistricts.length} / {dataset.amphoes.length} อำเภอ
          </div>
          <div className="subtle-meta">อาศัยแบบจำลองดาวเทียม GISTDA 100%</div>
        </div>
      </section>

      {/* 2. Data Sources Explanation */}
      <section className="method-grid" style={{ marginBottom: '1rem' }}>
        <article className="simple-card">
          <div className="method-title-row">
            <Satellite size={18} color="#0284c7" />
            <h3>1. GISTDA (ระบบเช็คฝุ่น — ข้อมูลหลัก 206 ตำบล)</h3>
          </div>
          <p className="method-text">
            <strong>ไม่ใช่เครื่องวัดจริงที่ติดตั้งครบ 206 ตำบล</strong> แต่เป็น{' '}
            <strong>ค่าประมาณการเชิงพื้นที่</strong> จากการนำภาพถ่ายดาวเทียมวงโคจรค้างฟ้า{' '}
            <strong>Himawari</strong> มาคำนวณค่า Aerosol Optical Depth (AOD) ร่วมกับข้อมูลลม ความชื้น
            ความกดอากาศ และปรับเทียบกับสถานีภาคพื้นดินของกรมควบคุมมลพิษ
          </p>
          <ul className="method-list">
            <li>ข้อดี: เห็นการกระจายตัวครอบคลุมทุกตำบล แม้ในพื้นที่ไม่มีเครื่องวัด</li>
            <li>ความน่าเชื่อถือ: สอดคล้องกับสถานีภาคพื้นดินประมาณ <strong>~80%</strong></li>
          </ul>
        </article>

        <article className="simple-card">
          <div className="method-title-row">
            <Radio size={18} color="#0f766e" />
            <h3>2. Air4Thai (คพ.) & CMUCCDC DustBoy</h3>
          </div>
          <p className="method-text">
            <strong>Air4Thai</strong> เป็นสถานีตรวจวัดมาตรฐานอ้างอิงภาครัฐ (ทั่วไทย ~96 สถานีใน 65 จังหวัด,
            ศรีสะเกษมี 1 สถานีหลัก) ส่วน <strong>DustBoy</strong> เป็นเครือข่ายเซนเซอร์ที่ติดตั้งตาม รพ./สสอ.
            ในระบบนี้คัดกรองพิกัดด้วย <em>Point-in-Polygon</em> กับ GeoJSON ศรีสะเกษ พบ 18 จุดจริง
          </p>
          <ul className="method-list">
            <li>
              ข้อจำกัดทางเทคนิค: เซิร์ฟเวอร์ Air4Thai ขาด Intermediate SSL Certificate ใน Node.js และ API
              ดึงค่าตัวเลขสดของ DustBoy (<code>open-api.cmuccdc.org</code>) ต้องใช้ API Key
            </li>
          </ul>
        </article>

        <article className="simple-card">
          <div className="method-title-row">
            <Globe size={18} color="#4f46e5" />
            <h3>3. Open-Meteo (Copernicus CAMS Model)</h3>
          </div>
          <p className="method-text">
            แบบจำลององค์ประกอบบรรยากาศระดับโลกของยุโรป (CAMS) ใช้เป็น{' '}
            <strong>แหล่งสอบทานอิสระ (Cross-Model Verification)</strong>{' '}
            และดึงอนุกรมเวลาย้อนหลัง 48 ชม. + พยากรณ์ 24 ชม. ณ พิกัด Centroid ของพื้นที่
          </p>
          <ul className="method-list">
            <li>
              ข้อจำกัด: ขนาด Grid หยาบกว่าโมเดลระดับประเทศ (~40 กม.) ค่าจึงมักต่ำกว่าจุดเผาไหม้เฉพาะที่ในระดับหมู่บ้าน
            </li>
          </ul>
        </article>
      </section>

      {/* 3. Covered vs Uncovered Districts Table */}
      <section className="overview-top-grid" style={{ marginBottom: '1rem' }}>
        <div className="simple-card">
          <div className="method-title-row">
            <CheckCircle2 size={17} color="#059669" />
            <h3>อำเภอที่มีจุดติดตั้งเซนเซอร์จริง ({coveredDistricts.length} อำเภอ)</h3>
          </div>
          <div className="pill-wrap">
            {coveredDistricts.map((a) => (
              <span key={a.ap_idn} className="coverage-badge has-sensor">
                อ.{a.ap_tn} ({a.sensorCount} จุด)
              </span>
            ))}
          </div>
        </div>

        <div className="simple-card">
          <div className="method-title-row">
            <AlertTriangle size={17} color="#d97706" />
            <h3>อำเภอที่ยังไม่มีเซนเซอร์ภาคพื้นดิน ({uncoveredDistricts.length} อำเภอ)</h3>
          </div>
          <p className="subtle-meta" style={{ margin: '0 0 0.55rem' }}>
            อำเภอเหล่านี้ยังไม่มีสถานี Air4Thai หรือ DustBoy ในทะเบียน ค่าทั้งหมดจึงมาจากโมเดลดาวเทียม GISTDA 100%:
          </p>
          <div className="pill-wrap">
            {uncoveredDistricts.map((a) => (
              <span key={a.ap_idn} className="coverage-badge sat-only">
                อ.{a.ap_tn}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Limitations & Data Health */}
      <section className="overview-top-grid">
        <div className="simple-card">
          <div className="method-title-row">
            <Database size={17} color="#0284c7" />
            <h3>ข้อจำกัดสำคัญที่ควรรู้ก่อนนำค่าไปใช้</h3>
          </div>
          <ul className="method-list">
            <li>
              <strong>เมฆหนาหรือฝนตก:</strong> ดาวเทียมมองผ่านแสงสะท้อน หากเมฆบังหนาแน่น ค่าประเมินอาจคลาดเคลื่อน
            </li>
            <li>
              <strong>การเผาเฉพาะจุดใกล้พื้นดิน:</strong> ค่าจากดาวเทียมวัดเชิงคอลัมน์ในชั้นบรรยากาศ อาจไม่สะท้อนควันไฟเฉพาะบ้านเรือนในระยะใกล้ได้ทันท่วงที
            </li>
            <li>
              <strong>ทศนิยมละเอียดไม่ได้แปลว่าแม่น 100%:</strong> ควรใช้ดูแนวโน้มและเปรียบเทียบระดับความรุนแรง (ดีมาก/ดี/ปานกลาง/เริ่มมีผลกระทบ) มากกว่ายึดทศนิยมหลักเดียว
            </li>
          </ul>
        </div>

        <div className="simple-card">
          <div className="method-title-row">
            <ShieldCheck size={17} color="#059669" />
            <h3>ผลการตรวจสอบความสมบูรณ์ของข้อมูลรอบล่าสุด</h3>
          </div>
          <div className="schema-list">
            <div className="schema-row">
              <code className="schema-key">อำเภอที่ผ่านตรวจ</code>
              <span className="schema-desc">{dataset.health.validAmphoes} / 22 อำเภอ</span>
            </div>
            <div className="schema-row">
              <code className="schema-key">ตำบลที่ผ่านตรวจ</code>
              <span className="schema-desc">{dataset.health.validTambons} / 206 ตำบล</span>
            </div>
            <div className="schema-row">
              <code className="schema-key">ค่าผิดปกติที่ตัดออก</code>
              <span className="schema-desc">{dataset.health.invalidRecordsSkipped} รายการ</span>
            </div>
            <div className="schema-row">
              <code className="schema-key">อายุข้อมูล GISTDA</code>
              <span className="schema-desc">
                {dataset.health.dataAgeMinutes} นาที ({dataset.health.isStale ? 'เก่ากว่า 2 ชม.' : 'สดใหม่'})
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
