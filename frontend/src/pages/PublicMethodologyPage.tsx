import {
  ArrowLeft,
  Flame,
  Globe,
  Radio,
  RefreshCw,
  Satellite,
  ShieldCheck,
  Wind,
} from 'lucide-react'
import { StatusBadge } from '../components/ui/StatusBadge'
import type { PublicMethodologyPayload } from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

interface PublicMethodologyPageProps {
  data: PublicMethodologyPayload
  onBackToPublic: () => void
  onRefresh: () => void
}

export function PublicMethodologyPage({
  data,
  onBackToPublic,
  onRefresh,
}: PublicMethodologyPageProps) {
  const provinceAqi = getAqiLevel(data.province.pm25)
  const air4thaiPm = data.groundComparison.air4thai.pm25
  const dustboyActive = data.groundComparison.dustboy.activeStations
  const dustboyTotal = data.groundComparison.dustboy.totalStations
  const dustboyLive = data.groundComparison.dustboy.liveReadingCount
  const camsPm = data.openMeteo?.currentPm25 ?? null

  const avgWind =
    data.windVectors.length > 0
      ? data.windVectors.reduce((sum, w) => sum + w.wind_speed_10m, 0) /
        data.windVectors.length
      : null

  return (
    <main className="page-container page-container-reading section-stack">
      <section className="weather-panel">
        <div className="card-header-row">
          <div style={{ minWidth: 0 }}>
            <StatusBadge tone="info" dot={false}>
              อธิบายแบบเข้าใจง่ายสำหรับประชาชน
            </StatusBadge>
            <h2 className="page-title" style={{ marginTop: '8px' }}>
              ข้อมูลฝุ่นศรีสะเกษมาจากไหน?
            </h2>
            <p className="subtle-meta" style={{ margin: '6px 0 0', lineHeight: 1.6 }}>
              ระบบรวบรวมข้อมูลจากดาวเทียมและเครื่องวัดจริงภาคพื้นดินหลายหน่วยงาน
              เพื่อให้ครอบคลุมครบทั้ง 22 อำเภอ 206 ตำบล ในจังหวัดศรีสะเกษ
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={onRefresh}>
              <RefreshCw size={14} />
              อัปเดตข้อมูล
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onBackToPublic}
            >
              <ArrowLeft size={14} />
              กลับหน้าหลัก
            </button>
          </div>
        </div>
      </section>

      <section className="weather-panel" aria-label="3 ขั้นตอนการทำงาน">
        <h3 className="weather-panel-title">สรุป 3 ขั้นตอนกว่าจะมาเป็นตัวเลขบนหน้าจอ</h3>
        <div className="pub-meth-steps">
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">1</span>
            <strong>รับค่าจากดาวเทียม & เครื่องวัด</strong>
            <p>
              ดึงภาพความเข้มข้นฝุ่นรายชั่วโมงจากดาวเทียม GISTDA ครบทุกตำบล
              ควบคู่ค่าจริงจากสถานีกรมควบคุมมลพิษและจุดติดตั้ง DustBoy
            </p>
          </div>
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">2</span>
            <strong>เทียบลมและจุดความร้อน</strong>
            <p>
              ดูทิศทางลมและพยากรณ์ฝุ่น 48 ชม. จาก Open-Meteo ร่วมกับจุดความร้อนจากดาวเทียม NASA
              เพื่อประเมินแนวโน้มการสะสมฝุ่น
            </p>
          </div>
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">3</span>
            <strong>แปลงเป็นคำแนะนำรายกลุ่ม</strong>
            <p>
              เทียบค่าฝุ่นกับเกณฑ์ 5 ระดับของกรมควบคุมมลพิษ
              แล้วสรุปเป็นคำแนะนำเฉพาะสำหรับเด็ก ผู้สูงอายุ และผู้ที่ทำงานกลางแจ้ง
            </p>
          </div>
        </div>
      </section>

      <section className="weather-panel" aria-label="ข้อมูลล่าสุดจากแต่ละแหล่ง">
        <div className="card-header-row">
          <h3 className="weather-panel-title">ค่าล่าสุดจากแต่ละแหล่งข้อมูลในระบบ</h3>
          <span className="subtle-meta tabular-nums">
            จ.ศรีสะเกษ ตอนนี้: <strong style={{ color: provinceAqi.color }}>{data.province.pm25.toFixed(1)} µg/m³</strong> ({provinceAqi.labelTh})
          </span>
        </div>

        <div className="pub-meth-sources">
          <div className="pub-meth-source-item">
            <div className="pub-meth-source-head">
              <Satellite size={16} style={{ color: 'var(--accent-text)' }} />
              <strong>ดาวเทียม GISTDA</strong>
            </div>
            <div className="pub-meth-source-val tabular-nums">
              {data.province.pm25.toFixed(1)} <small>µg/m³</small>
            </div>
            <p className="pub-meth-source-note">
              ประเมินจากค่าความขุ่นมัวของบรรยากาศ (AOD) ครอบคลุม 22 อำเภอ 206 ตำบล
            </p>
          </div>

          <div className="pub-meth-source-item">
            <div className="pub-meth-source-head">
              <Radio size={16} style={{ color: '#7c3aed' }} />
              <strong>กรมควบคุมมลพิษ (Air4Thai)</strong>
            </div>
            <div className="pub-meth-source-val tabular-nums">
              {air4thaiPm !== null ? (
                <>
                  {air4thaiPm.toFixed(1)} <small>µg/m³</small>
                </>
              ) : (
                <span className="subtle-meta" style={{ fontSize: '0.9rem' }}>รออัปเดตล่าสุด</span>
              )}
            </div>
            <p className="pub-meth-source-note">
              สถานีวัดมาตรฐานอ้างอิงในพื้นที่ อ.เมืองศรีสะเกษ (1 สถานี)
            </p>
          </div>

          <div className="pub-meth-source-item">
            <div className="pub-meth-source-head">
              <Globe size={16} style={{ color: '#0f766e' }} />
              <strong>เครือข่าย DustBoy (CMU)</strong>
            </div>
            <div className="pub-meth-source-val tabular-nums">
              {dustboyActive}/{dustboyTotal} <small>จุดออนไลน์</small>
            </div>
            <p className="pub-meth-source-note">
              เซนเซอร์ภาคพื้นดินระดับชุมชน{dustboyLive > 0 ? ` (ดึงค่าสดได้ ${dustboyLive} จุด)` : ''}
            </p>
          </div>

          <div className="pub-meth-source-item">
            <div className="pub-meth-source-head">
              <Wind size={16} style={{ color: '#0284c7' }} />
              <strong>Open-Meteo & NASA FIRMS</strong>
            </div>
            <div className="pub-meth-source-val tabular-nums">
              {camsPm !== null ? `${camsPm.toFixed(1)} µg/m³` : 'พร้อมใช้งาน'}
              {avgWind !== null ? <small> • ลม {avgWind.toFixed(0)} km/h</small> : null}
            </div>
            <p className="pub-meth-source-note">
              <Flame size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
              พยากรณ์ CAMS 48 ชม. และตรวจจับจุดความร้อนในจังหวัด ({data.hotspotSummary.recentCount} จุด)
            </p>
          </div>
        </div>
      </section>

      <section className="weather-panel" aria-label="ข้อควรรู้ในการอ่านค่า">
        <div className="pub-meth-note">
          <ShieldCheck size={18} style={{ color: 'var(--status-success)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>ทำไมตัวเลขของแต่ละแหล่งอาจต่างกันเล็กน้อย?</strong>
            <p className="subtle-meta" style={{ margin: '4px 0 0', lineHeight: 1.6 }}>
              สถานีวัดจริงวัดอากาศเฉพาะจุดที่ตั้งเครื่อง ส่วนดาวเทียม GISTDA และโมเดล Open-Meteo
              เป็นการประเมินค่าเฉลี่ยในพื้นที่กว้างเพื่ออุดช่องว่างในตำบลที่ยังไม่มีเครื่องวัด
              ระบบจึงแสดงข้อมูลจากดาวเทียมเป็นหลักและเทียบกับสถานีจริงให้ตรวจสอบควบคู่กันครับ
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onBackToPublic}
          >
            <ArrowLeft size={15} />
            กลับไปเช็กค่าฝุ่นพื้นที่ของคุณ
          </button>
        </div>
      </section>
    </main>
  )
}
