import {
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import {
  SourceLogoBadge,
  type DataAgencyId,
} from '../components/public/SourceLogoBadge'
import { StatusBadge } from '../components/ui/StatusBadge'
import type { PublicMethodologyPayload } from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

interface PublicMethodologyPageProps {
  data: PublicMethodologyPayload
  onRefresh: () => void
}

interface SourceCardSpec {
  id: DataAgencyId
  name: string
  orgTh: string
  methodTag: string
  latestValue: string
  secondaryValue?: string
  updatedLabel: string
  statusTone: 'success' | 'warning' | 'neutral'
  statusText: string
  description: string
  scopeNote: string
  creditLabel: string
  creditUrl: string
}

function formatThaiTime(iso?: string | null): string {
  if (!iso) return 'รออัปเดต'
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return iso
  return new Date(ts).toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }) + ' น.'
}

export function PublicMethodologyPage({
  data,
  onRefresh,
}: PublicMethodologyPageProps) {
  const provinceAqi = getAqiLevel(data.province.pm25)
  const air4thai = data.groundComparison.air4thai
  const dustboy = data.groundComparison.dustboy
  const camsPm25 = data.openMeteo?.currentPm25 ?? null
  const camsPm10 = data.openMeteo?.currentPm10 ?? null

  const avgWind =
    data.windVectors.length > 0
      ? data.windVectors.reduce((sum, w) => sum + w.wind_speed_10m, 0) /
        data.windVectors.length
      : null

  const latestWindTime = data.windVectors[0]?.recorded_at ?? null

  const sources: SourceCardSpec[] = [
    {
      id: 'gistda',
      name: 'GISTDA (ระบบเช็คฝุ่น)',
      orgTh: 'สำนักงานพัฒนาเทคโนโลยีอวกาศและภูมิสารสนเทศ (องค์การมหาชน)',
      methodTag: 'ดาวเทียม Himawari (AOD) + อุตุนิยมวิทยา',
      latestValue: `${data.province.pm25.toFixed(1)} µg/m³`,
      secondaryValue: `เฉลี่ย 24 ชม. ${data.province.pm25Avg24hr.toFixed(1)} µg/m³`,
      updatedLabel: formatThaiTime(data.health.dataTimestampIso),
      statusTone: data.health.isStale ? 'warning' : 'success',
      statusText: data.health.isStale ? 'ข้อมูลค้างอัปเดต' : 'อัปเดตปกติ',
      description:
        'ประเมินค่า PM2.5 รายชั่วโมงจากค่าความขุ่นมัวของบรรยากาศ (AOD) ร่วมกับแบบจำลองสภาพอากาศ ครอบคลุมพื้นที่ที่ไม่มีเครื่องวัดภาคพื้นดิน',
      scopeNote: 'ความละเอียดระดับตำบล (22 อำเภอ 206 ตำบล) • มีเฉพาะค่า PM2.5',
      creditLabel: 'pm25.gistda.or.th',
      creditUrl: 'https://pm25.gistda.or.th/',
    },
    {
      id: 'air4thai',
      name: 'Air4Thai (สถานี 112t)',
      orgTh: 'กรมควบคุมมลพิษ (Pollution Control Department)',
      methodTag: 'สถานีตรวจวัดมาตรฐานภาคพื้นดิน',
      latestValue:
        air4thai.pm25 !== null ? `${air4thai.pm25.toFixed(1)} µg/m³` : 'รออัปเดต',
      secondaryValue:
        air4thai.pm10 !== null
          ? `PM10: ${air4thai.pm10.toFixed(1)} µg/m³`
          : 'PM10: สถานีนี้ไม่รายงาน',
      updatedLabel: formatThaiTime(air4thai.recordedAt),
      statusTone: air4thai.pm25 !== null ? 'success' : 'warning',
      statusText: air4thai.pm25 !== null ? 'ตรวจวัดจริง' : 'รอสัญญาณ',
      description:
        'สถานีอ้างอิงมาตรฐาน ณ สถานีอุตุนิยมวิทยาศรีสะเกษ ต.หนองครก อ.เมือง ใช้เทียบเคียงความแม่นยำกับค่าประมาณการจากดาวเทียม',
      scopeNote: 'จุดเดียวใน จ.ศรีสะเกษ (ต.หนองครก) • รายงาน PM2.5 และ AQI',
      creditLabel: 'air4thai.pcd.go.th',
      creditUrl: 'https://air4thai.pcd.go.th/',
    },
    {
      id: 'dustboy',
      name: 'DustBoy (CMUCCDC)',
      orgTh: 'ศูนย์ข้อมูลการเปลี่ยนแปลงสภาพภูมิอากาศ มหาวิทยาลัยเชียงใหม่',
      methodTag: 'เครือข่ายเซนเซอร์ระดับชุมชน (IoT)',
      latestValue: `${dustboy.activeStations}/${dustboy.totalStations} จุด`,
      secondaryValue:
        dustboy.liveReadingCount > 0
          ? `ดึงค่าสดได้ ${dustboy.liveReadingCount} จุด`
          : 'อ้างอิงพิกัดสถานีในจังหวัด',
      updatedLabel: formatThaiTime(data.fetchedAt),
      statusTone: dustboy.liveReadingCount > 0 ? 'success' : 'neutral',
      statusText: dustboy.liveReadingCount > 0 ? 'มีค่าสด' : 'ข้อมูลพิกัด',
      description:
        'เครื่องวัดฝุ่นละอองขนาดเล็กภาคประชาชนและโรงเรียน/โรงพยาบาล ช่วยเพิ่มความถี่ในการเฝ้าระวังระดับตำบล',
      scopeNote: `ลงทะเบียนใน จ.ศรีสะเกษ ${dustboy.totalStations} จุด`,
      creditLabel: 'cmuccdc.org',
      creditUrl: 'https://www.cmuccdc.org/',
    },
    {
      id: 'open-meteo',
      name: 'Open-Meteo (ECMWF CAMS)',
      orgTh: 'Open-Meteo Air Quality & Weather API (Copernicus CAMS)',
      methodTag: 'แบบจำลองบรรยากาศโลก (Data Assimilation)',
      latestValue:
        camsPm25 !== null ? `${camsPm25.toFixed(1)} µg/m³` : 'พร้อมใช้งาน',
      secondaryValue: [
        camsPm10 !== null ? `PM10: ${camsPm10.toFixed(1)} µg/m³` : null,
        avgWind !== null ? `ลมเฉลี่ย ${avgWind.toFixed(0)} km/h` : null,
      ]
        .filter(Boolean)
        .join(' • '),
      updatedLabel: formatThaiTime(data.openMeteo?.currentTime ?? latestWindTime),
      statusTone: camsPm25 !== null ? 'success' : 'neutral',
      statusText: 'พยากรณ์ 48 ชม.',
      description:
        'รวมข้อมูลดาวเทียมยุโรป (Sentinel) เข้ากับแบบจำลองสภาพอากาศ เพื่อพยากรณ์แนวโน้ม PM2.5/PM10 และทิศทางลมล่วงหน้า 48 ชั่วโมง',
      scopeNote: 'ความละเอียดกริด ~40 × 40 กม. (เหมาะกับดูแนวโน้มและลม)',
      creditLabel: 'open-meteo.com',
      creditUrl: 'https://open-meteo.com/en/docs/air-quality-api',
    },
    {
      id: 'nasa-firms',
      name: 'NASA FIRMS (VIIRS)',
      orgTh: 'Fire Information for Resource Management System, NASA',
      methodTag: 'ดาวเทียมตรวจจับจุดความร้อน (Hotspot)',
      latestValue: `${data.hotspotSummary.recentCount} จุด`,
      secondaryValue: `แหล่งข้อมูล ${data.hotspotSummary.source}`,
      updatedLabel: formatThaiTime(data.fetchedAt),
      statusTone: data.hotspotSummary.configured ? 'success' : 'neutral',
      statusText: data.hotspotSummary.configured ? 'เชื่อมต่อแล้ว' : 'สรุปในระบบ',
      description:
        'ตรวจจับความผิดปกติของความร้อนบนพื้นผิวโลกจากดาวเทียม เพื่อติดตามพื้นที่เสี่ยงการเผาในที่โล่งและทิศทางควัน',
      scopeNote: `กรอบพิกัด จ.ศรีสะเกษ (${data.hotspotSummary.bbox})`,
      creditLabel: 'firms.modaps.eosdis.nasa.gov',
      creditUrl: 'https://firms.modaps.eosdis.nasa.gov/',
    },
  ]

  return (
    <main className="page-container page-container-learn section-stack">
      <section className="weather-panel" aria-label="3 ขั้นตอนการทำงาน">
        <h3 className="weather-panel-title">สรุป 3 ขั้นตอนกว่าจะมาเป็นตัวเลขบนหน้าจอ</h3>
        <div className="pub-meth-steps">
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">1</span>
            <strong>รับค่าจากดาวเทียม &amp; เครื่องวัด</strong>
            <p>
              ดึงค่าฝุ่นรายชั่วโมงจากดาวเทียม GISTDA ครบทุกตำบล
              ควบคู่ค่าจริงจากสถานีกรมควบคุมมลพิษ (112t) และเครือข่าย DustBoy
            </p>
          </div>
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">2</span>
            <strong>เทียบลมและจุดความร้อน</strong>
            <p>
              วิเคราะห์ความเร็วลมและพยากรณ์ 48 ชม. จาก Open-Meteo ร่วมกับจุดความร้อนจาก NASA FIRMS
              เพื่อประเมินการสะสมฝุ่น
            </p>
          </div>
          <div className="pub-meth-step">
            <span className="pub-meth-step-num">3</span>
            <strong>แปลงเป็นคำแนะนำรายกลุ่ม</strong>
            <p>
              เทียบค่าฝุ่นกับเกณฑ์ 5 ระดับของกรมควบคุมมลพิษ
              แล้วสรุปเป็นคำแนะนำเฉพาะสำหรับเด็ก ผู้สูงอายุ และผู้ทำงานกลางแจ้ง
            </p>
          </div>
        </div>
      </section>

      <section className="weather-panel" aria-label="แหล่งข้อมูลและเครดิตหน่วยงาน">
        <div className="card-header-row" style={{ marginBottom: '16px' }}>
          <div>
            <h3 className="weather-panel-title">แหล่งข้อมูลทั้งหมด &amp; ค่าล่าสุดในระบบ</h3>
            <p className="subtle-meta" style={{ margin: '4px 0 0' }}>
              อ้างอิงและให้เครดิตหน่วยงานเจ้าของข้อมูลโดยตรง พร้อมขอบเขตความละเอียดของแต่ละแหล่ง
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span className="subtle-meta tabular-nums">
              จ.ศรีสะเกษ ตอนนี้:{' '}
              <strong style={{ color: provinceAqi.color }}>
                {data.province.pm25.toFixed(1)} µg/m³
              </strong>{' '}
              ({provinceAqi.labelTh})
            </span>
            <button type="button" className="btn btn-sm" onClick={onRefresh}>
              <RefreshCw size={14} />
              อัปเดตข้อมูล
            </button>
          </div>
        </div>

        <div className="pub-meth-credit-grid">
          {sources.map((src) => (
            <article key={src.id} className="pub-meth-credit-card">
              <div className="pub-meth-credit-top">
                <div className="pub-meth-credit-brand">
                  <SourceLogoBadge agency={src.id} size={42} />
                  <div className="pub-meth-credit-titles">
                    <strong>{src.name}</strong>
                    <span className="pub-meth-credit-org">{src.orgTh}</span>
                  </div>
                </div>
                <StatusBadge tone={src.statusTone} dot={false}>
                  {src.statusText}
                </StatusBadge>
              </div>

              <div className="pub-meth-credit-metric">
                <div className="pub-meth-credit-val tabular-nums">{src.latestValue}</div>
                {src.secondaryValue && (
                  <div className="pub-meth-credit-subval tabular-nums">
                    {src.secondaryValue}
                  </div>
                )}
              </div>

              <p className="pub-meth-credit-desc">{src.description}</p>

              <div className="pub-meth-credit-meta">
                <span className="pub-meth-credit-tag">{src.methodTag}</span>
                <span className="pub-meth-credit-scope">{src.scopeNote}</span>
              </div>

              <div className="pub-meth-credit-footer">
                <span className="pub-meth-credit-time tabular-nums">
                  <Clock size={13} />
                  อัปเดต: {src.updatedLabel}
                </span>
                <a
                  href={src.creditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-meth-credit-link"
                >
                  <span>{src.creditLabel}</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="weather-panel" aria-label="ข้อควรรู้ในการอ่านค่า">
        <div className="pub-meth-note">
          <ShieldCheck
            size={18}
            style={{ color: 'var(--status-success)', flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <strong>ทำไมตัวเลขของแต่ละแหล่งอาจต่างกันเล็กน้อย?</strong>
            <p className="subtle-meta" style={{ margin: '4px 0 0', lineHeight: 1.6 }}>
              สถานีวัดจริง (Air4Thai / DustBoy) วัดอากาศเฉพาะจุดที่ตั้งเครื่อง ส่วนดาวเทียม GISTDA
              ประเมินค่าเฉลี่ยรายตำบล (~80% สอดคล้องกับภาคพื้นดิน) และโมเดล Open-Meteo ใช้กริดใหญ่
              ~40×40 กม. เพื่อดูแนวโน้มและพยากรณ์ล่วงหน้า ระบบจึงนำมาแสดงควบคู่กันเพื่อให้ประชาชนเห็นภาพครบที่สุด
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
