import { ArrowDown, ArrowRight, CloudSun, Cpu, Radio, Satellite } from 'lucide-react'

interface AodModelDiagramProps {
  avgWindKmh: number | null
  windDirectionDeg: number | null
  avgTempC: number | null
  gistdaPm25: number
  air4thaiPm25: number | null
  camsPm25: number | null
}

function formatWindCompass(deg: number | null): string {
  if (deg === null || !Number.isFinite(deg)) return 'ไม่ระบุทิศ'
  const dirs = ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ']
  const idx = Math.round(((deg % 360) / 45)) % 8
  return `${dirs[idx]} (${Math.round(deg)}°)`
}

export function AodModelDiagram({
  avgWindKmh,
  windDirectionDeg,
  avgTempC,
  gistdaPm25,
  air4thaiPm25,
  camsPm25,
}: AodModelDiagramProps) {
  return (
    <div className="aod-diagram" aria-label="แผนภาพการแปลงค่า AOD และอุตุนิยมวิทยาด้วยโมเดล AI">
      {/* Row 1: 3 Physical Inputs */}
      <div className="aod-inputs-grid">
        <div className="aod-node">
          <div className="aod-node-head">
            <Satellite size={16} style={{ color: 'var(--accent-primary)' }} />
            <strong>1. ค่า AOD จากดาวเทียม Himawari</strong>
          </div>
          <p className="aod-node-desc">
            <strong>Aerosol Optical Depth (AOD)</strong> คือค่าความทึบแสงจากฝุ่นละอองตลอดคอลัมน์อากาศตั้งแต่ผิวพื้นถึงยอดบรรยากาศ{' '}
            <em>(ยังไม่ใช่ค่าที่ความสูงระดับการหายใจโดยตรง)</em>
          </p>
          <div className="aod-node-meta">ความถี่: ทุก 1 ชม. • ครอบคลุม 206 ตำบล</div>
        </div>

        <div className="aod-node">
          <div className="aod-node-head">
            <CloudSun size={16} style={{ color: '#0284c7' }} />
            <strong>2. ค่าอุตุนิยมวิทยา (กรมอุตุฯ / NWP)</strong>
          </div>
          <p className="aod-node-desc">
            ใช้<strong>ความชื้นสัมพัทธ์ (RH)</strong> แก้ผลฝุ่นบวมน้ำ, <strong>ความสูงชั้นผสมอากาศ (PBLH)</strong> คำนวณความเข้มข้นใกล้พื้นดิน ร่วมกับ<strong>ลมและอุณหภูมิ</strong>
          </p>
          <div className="aod-node-meta tabular-nums">
            ลมล่าสุด:{' '}
            {avgWindKmh !== null
              ? `${avgWindKmh.toFixed(1)} กม./ชม. (${formatWindCompass(windDirectionDeg)})`
              : 'รอข้อมูลลม'}{' '}
            {avgTempC !== null ? `• ${avgTempC.toFixed(1)}°C` : ''}
          </div>
        </div>

        <div className="aod-node">
          <div className="aod-node-head">
            <Radio size={16} style={{ color: '#6d28d9' }} />
            <strong>3. หมุดจริงกรมควบคุมมลพิษ (PCD)</strong>
          </div>
          <p className="aod-node-desc">
            ค่าตรวจวัดมาตรฐานภาคพื้นดินจากสถานี <strong>Air4Thai</strong> ทั่วประเทศ ใช้เป็น <strong>Ground Truth</strong> ปรับเทียบความคลาดเคลื่อนของดาวเทียม
          </p>
          <div className="aod-node-meta tabular-nums">
            ศรีสะเกษ (112t):{' '}
            {air4thaiPm25 !== null ? `${air4thaiPm25.toFixed(1)} µg/m³` : 'รอค่าจากสถานี'}
          </div>
        </div>
      </div>

      {/* Flow Connector */}
      <div className="aod-flow-arrow" aria-hidden="true">
        <ArrowDown size={16} />
        <span>ผสานตัวแปรทั้งหมดเข้าสู่โมเดลปรับเทียบ</span>
      </div>

      {/* Row 2: AI Model Processing -> Outputs */}
      <div className="aod-model-box">
        <div className="aod-node-head">
          <Cpu size={17} style={{ color: 'var(--accent-primary)' }} />
          <strong>โมเดล AI / Machine Learning Calibration (GISTDA CheckDust)</strong>
        </div>
        <p className="aod-node-desc" style={{ marginBottom: '10px' }}>
          โมเดลเรียนรู้ความสัมพันธ์แบบไม่เชิงเส้นระหว่าง{' '}
          <code>AOD + RH + PBLH + Wind + Temp</code> เทียบกับค่าตรวจวัดจริงจากสถานีกรมควบคุมมลพิษ
          แล้วประมาณค่า PM2.5 ระดับผิวพื้นลงสู่กริดย่อยครบทั้ง 22 อำเภอ 206 ตำบล{' '}
          <span className="tabular-nums">(ความสอดคล้อง ~80% ในฤดูฝุ่น, MAE ~4–5 µg/m³)</span>
        </p>

        <div className="aod-compare-strip tabular-nums">
          <div className="aod-compare-item">
            <span className="aod-compare-label">ผลลัพธ์ GISTDA (เฉลี่ย จ.ศรีสะเกษ)</span>
            <strong>{gistdaPm25.toFixed(1)} µg/m³</strong>
          </div>
          <ArrowRight size={14} className="aod-compare-sep" aria-hidden="true" />
          <div className="aod-compare-item">
            <span className="aod-compare-label">เทียบสถานีจริง Air4Thai (112t)</span>
            <strong>
              {air4thaiPm25 !== null ? `${air4thaiPm25.toFixed(1)} µg/m³` : '—'}
            </strong>
          </div>
          <ArrowRight size={14} className="aod-compare-sep" aria-hidden="true" />
          <div className="aod-compare-item">
            <span className="aod-compare-label">เทียบแบบจำลองยุโรป CAMS (~40 กม.)</span>
            <strong>
              {camsPm25 !== null ? `${camsPm25.toFixed(1)} µg/m³` : '—'}
            </strong>
          </div>
        </div>
      </div>
    </div>
  )
}
