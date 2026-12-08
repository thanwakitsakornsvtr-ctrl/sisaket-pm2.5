import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { SlideOverDrawer } from '../ui/SlideOverDrawer'
import { StatusBadge } from '../ui/StatusBadge'
import type {
  Air4ThaiLiveReading,
  AmphoePm25,
  DustBoyStationReading,
} from '../../types/pm25'

interface SensorCoverageDrawerProps {
  open: boolean
  onClose: () => void
  air4thai: Air4ThaiLiveReading | null
  dustboyStations: DustBoyStationReading[]
  dustboyApiKeyConfigured: boolean
  amphoes: AmphoePm25[]
  coveredDistricts: Array<AmphoePm25 & { sensorCount: number }>
  uncoveredDistricts: AmphoePm25[]
}

type DrawerTab = 'stations' | 'districts'

export function SensorCoverageDrawer({
  open,
  onClose,
  air4thai,
  dustboyStations,
  dustboyApiKeyConfigured,
  amphoes,
  coveredDistricts,
  uncoveredDistricts,
}: SensorCoverageDrawerProps) {
  const [tab, setTab] = useState<DrawerTab>('stations')
  const [query, setQuery] = useState('')

  const amphoePmMap = useMemo(
    () => new Map(amphoes.map((a) => [a.ap_tn, a.pm25])),
    [amphoes]
  )

  const q = query.trim().toLowerCase()

  const filteredStations = useMemo(() => {
    return dustboyStations.filter(
      (s) =>
        !q ||
        s.nameTh.toLowerCase().includes(q) ||
        (s.amphoeNameTh ?? '').toLowerCase().includes(q) ||
        (s.tambonNameTh ?? '').toLowerCase().includes(q) ||
        s.stationId.toLowerCase().includes(q)
    )
  }, [dustboyStations, q])

  const showAir4Thai =
    air4thai &&
    (!q ||
      air4thai.nameTh.toLowerCase().includes(q) ||
      air4thai.areaTh.toLowerCase().includes(q) ||
      air4thai.stationId.toLowerCase().includes(q))

  return (
    <SlideOverDrawer
      open={open}
      onClose={onClose}
      width={680}
      title="รายละเอียดพิกัดจุดตรวจวัดและ 22 อำเภอ"
      subtitle="พิกัด GPS สถานที่ติดตั้ง และสถานะการรายงานผลเทียบกับ GISTDA"
    >
      <div className="drawer-tabs" role="tablist" aria-label="หมวดรายละเอียด">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'stations'}
          className={`level-tab ${tab === 'stations' ? 'active' : ''}`}
          onClick={() => setTab('stations')}
        >
          จุดตรวจวัดภาคพื้นดิน ({(air4thai ? 1 : 0) + dustboyStations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'districts'}
          className={`level-tab ${tab === 'districts' ? 'active' : ''}`}
          onClick={() => setTab('districts')}
        >
          ความครอบคลุม {amphoes.length} อำเภอ
        </button>
      </div>

      {tab === 'stations' ? (
        <div className="section-stack" style={{ gap: '12px' }}>
          <div className="drawer-search-box">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อสถานี, อำเภอ หรือตำบล..."
              aria-label="ค้นหาสถานีตรวจวัด"
            />
          </div>

          {!dustboyApiKeyConfigured && (
            <p className="subtle-meta" style={{ margin: 0 }}>
              หมายเหตุ: Air4Thai (112t) ดึงค่า PM2.5 สดได้แล้ว ส่วนจุด DustBoy แสดงพิกัด-สถานะออนไลน์จริง (หากต้องการค่า PM2.5 รายหัววัด DustBoy สามารถเพิ่ม <code>CMUCCDC_API_KEY</code> ใน <code>.env</code>)
            </p>
          )}

          <div className="pipeline-table-wrap">
            <table className="pipeline-table tabular-nums">
              <thead>
                <tr>
                  <th>เครือข่าย</th>
                  <th>สถานที่ / สถานี</th>
                  <th>พื้นที่</th>
                  <th>พิกัด (Lat, Lng)</th>
                  <th>ค่า / GISTDA</th>
                </tr>
              </thead>
              <tbody>
                {showAir4Thai && air4thai && (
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
                        <strong>{air4thai.pm25.toFixed(1)} µg/m³ (สด)</strong>
                      ) : (
                        <span>ไม่พร้อมใช้งาน</span>
                      )}
                    </td>
                  </tr>
                )}
                {filteredStations.map((st) => {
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
                            {gPm !== undefined
                              ? ` • GISTDA ${gPm.toFixed(1)}`
                              : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {!showAir4Thai && filteredStations.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '16px' }}>
                      ไม่พบสถานีที่ตรงกับคำค้นหา
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="section-stack" style={{ gap: '16px' }}>
          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>
              อำเภอที่มีจุดตรวจวัดภาคพื้นดิน ({coveredDistricts.length} อำเภอ)
            </h3>
            <div className="pill-wrap">
              {coveredDistricts.map((a) => (
                <StatusBadge key={a.ap_idn} tone="success" dot={false}>
                  อ.{a.ap_tn} ({a.sensorCount} จุด • {a.pm25.toFixed(1)} µg/m³)
                </StatusBadge>
              ))}
            </div>
          </div>

          <div>
            <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>
              อำเภอที่ใช้ค่าประมาณการจากดาวเทียม GISTDA ({uncoveredDistricts.length} อำเภอ)
            </h3>
            <div className="pill-wrap">
              {uncoveredDistricts.map((a) => (
                <StatusBadge key={a.ap_idn} tone="warning" dot={false}>
                  อ.{a.ap_tn} ({a.pm25.toFixed(1)} µg/m³)
                </StatusBadge>
              ))}
            </div>
          </div>
        </div>
      )}
    </SlideOverDrawer>
  )
}
