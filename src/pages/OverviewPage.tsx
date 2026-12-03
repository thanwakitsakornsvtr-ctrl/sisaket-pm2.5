import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  Navigation,
  Radio,
  Satellite,
  Search,
} from 'lucide-react'
import { TrendSparkline } from '../components/TrendSparkline'
import type {
  AmphoePm25,
  GroundSensorSite,
  OpenMeteoComparison,
  SisaketDataset,
} from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

interface OverviewPageProps {
  dataset: SisaketDataset
  groundSensors: GroundSensorSite[]
  openMeteo: OpenMeteoComparison | null
  openMeteoLoading: boolean
  selectedAmphoeId: number | null
  onSelectAmphoe: (amphoeId: number | null) => void
  onOpenOnMap: (target: { amphoeId: number | null; tambonId: number | null }) => void
}

type SortOption = 'pm-desc' | 'pm-asc' | 'name-asc'

export function OverviewPage({
  dataset,
  groundSensors,
  openMeteo,
  openMeteoLoading,
  selectedAmphoeId,
  onSelectAmphoe,
  onOpenOnMap,
}: OverviewPageProps) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('pm-desc')

  const provincePm = dataset.province.pm25
  const provinceAvg24 = dataset.province.pm25Avg24hr
  const provinceAqi = getAqiLevel(provincePm)

  const sensorCountByAmphoe = useMemo(() => {
    const m = new Map<number, number>()
    for (const s of groundSensors) {
      if (s.amphoeCode) {
        m.set(s.amphoeCode, (m.get(s.amphoeCode) ?? 0) + 1)
      }
    }
    return m
  }, [groundSensors])

  const sensorCountByTambon = useMemo(() => {
    const m = new Map<number, number>()
    for (const s of groundSensors) {
      if (s.tambonCode) {
        m.set(s.tambonCode, (m.get(s.tambonCode) ?? 0) + 1)
      }
    }
    return m
  }, [groundSensors])

  const sortedAmphoesByPm = useMemo(
    () => [...dataset.amphoes].sort((a, b) => b.pm25 - a.pm25),
    [dataset.amphoes]
  )
  const sortedTambonsByPm = useMemo(
    () => [...dataset.tambons].sort((a, b) => b.pm25 - a.pm25),
    [dataset.tambons]
  )

  const highestAmphoe = sortedAmphoesByPm[0]
  const lowestAmphoe = sortedAmphoesByPm[sortedAmphoesByPm.length - 1]
  const highestTambon = sortedTambonsByPm[0]
  const lowestTambon = sortedTambonsByPm[sortedTambonsByPm.length - 1]

  const selectedAmphoe: AmphoePm25 | undefined = useMemo(
    () => dataset.amphoes.find((a) => a.ap_idn === selectedAmphoeId),
    [dataset.amphoes, selectedAmphoeId]
  )

  const query = search.trim().toLowerCase()

  const visibleAmphoes = useMemo(() => {
    return dataset.amphoes
      .filter(
        (a) =>
          !query ||
          a.ap_tn.toLowerCase().includes(query) ||
          a.ap_en.toLowerCase().includes(query)
      )
      .sort((a, b) => {
        if (sortBy === 'pm-desc') return b.pm25 - a.pm25
        if (sortBy === 'pm-asc') return a.pm25 - b.pm25
        return a.ap_tn.localeCompare(b.ap_tn, 'th')
      })
  }, [dataset.amphoes, query, sortBy])

  const visibleTambons = useMemo(() => {
    if (!selectedAmphoeId) return []
    return dataset.tambons
      .filter(
        (t) =>
          t.ap_idn === selectedAmphoeId &&
          (!query ||
            t.tb_tn.toLowerCase().includes(query) ||
            t.tb_en.toLowerCase().includes(query))
      )
      .sort((a, b) => {
        if (sortBy === 'pm-desc') return b.pm25 - a.pm25
        if (sortBy === 'pm-asc') return a.pm25 - b.pm25
        return a.tb_tn.localeCompare(b.tb_tn, 'th')
      })
  }, [dataset.tambons, selectedAmphoeId, query, sortBy])

  const camsCurrent = openMeteo?.currentPm25 ?? null
  const modelDiff =
    camsCurrent !== null ? Number((provincePm - camsCurrent).toFixed(1)) : null

  return (
    <main className="page-container">
      {/* 1. Top Pair: Province Summary + Cross-Model & 48h Trend */}
      <section className="overview-top-grid">
        <div className="simple-card province-summary-card">
          <div className="card-header-row">
            <span
              className="aqi-badge"
              style={{
                background: provinceAqi.badgeBg,
                color: provinceAqi.badgeText,
                border: `1px solid ${provinceAqi.borderColor}`,
              }}
            >
              {provinceAqi.labelTh} ({provinceAqi.labelEn})
            </span>
            <span className="subtle-meta">
              จ.ศรีสะเกษ • 22 อำเภอ • 206 ตำบล
            </span>
          </div>

          <div style={{ margin: '0.65rem 0 0.45rem' }}>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              ค่า PM2.5 ภาพรวมจังหวัด (GISTDA Satellite Model)
            </div>
            <div className="hero-pm-row" style={{ marginTop: '0.25rem' }}>
              <div>
                <span className="hero-pm-value" style={{ color: provinceAqi.color }}>
                  {provincePm.toFixed(1)}
                </span>
                <span className="pm-unit">µg/m³</span>
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                เฉลี่ย 24 ชม.: <strong>{provinceAvg24.toFixed(1)} µg/m³</strong>
              </div>
            </div>
          </div>

          <p className="advice-line">{provinceAqi.adviceTh}</p>
        </div>

        <div className="simple-card">
          <div className="card-header-row" style={{ marginBottom: '0.5rem' }}>
            <strong style={{ fontSize: '0.94rem' }}>
              สอบทานข้ามโมเดล & แนวโน้ม 48 ชม. — จ.ศรีสะเกษ
            </strong>
            <span className="subtle-meta">GISTDA vs Open-Meteo CAMS</span>
          </div>

          <div className="compare-metrics-row">
            <div className="compare-metric">
              <span className="compare-label">GISTDA Model</span>
              <strong style={{ color: provinceAqi.color, fontSize: '1.1rem' }}>
                {provincePm.toFixed(1)} µg/m³
              </strong>
            </div>
            <div className="compare-metric">
              <span className="compare-label">Open-Meteo CAMS</span>
              <strong style={{ color: '#0f766e', fontSize: '1.1rem' }}>
                {openMeteoLoading
                  ? '...'
                  : camsCurrent !== null
                    ? `${camsCurrent.toFixed(1)} µg/m³`
                    : 'N/A'}
              </strong>
            </div>
            <div className="compare-metric">
              <span className="compare-label">ส่วนต่าง (Δ)</span>
              <strong style={{ color: '#334155', fontSize: '1.1rem' }}>
                {modelDiff !== null
                  ? `${modelDiff >= 0 ? '+' : ''}${modelDiff} µg/m³`
                  : '-'}
              </strong>
            </div>
          </div>

          {openMeteo ? (
            <TrendSparkline
              hourly={openMeteo.hourly}
              gistdaValue={provincePm}
              height={92}
            />
          ) : (
            <div className="subtle-meta" style={{ padding: '1rem 0' }}>
              {openMeteoLoading
                ? 'กำลังโหลดกราฟแนวโน้มจาก Open-Meteo...'
                : 'ไม่สามารถเชื่อมต่อ Open-Meteo ได้ในขณะนี้'}
            </div>
          )}
        </div>
      </section>

      {/* 2. Min / Max Highlights (4 clean boxes) */}
      <section className="extremes-grid" aria-label="อำเภอและตำบลสูงสุด-ต่ำสุด">
        {highestAmphoe && (
          <button
            type="button"
            className="extreme-box"
            onClick={() => {
              setSearch('')
              onSelectAmphoe(highestAmphoe.ap_idn)
            }}
          >
            <span className="mini-stat-label">อำเภอค่าฝุ่นสูงสุด</span>
            <strong className="extreme-name">อ.{highestAmphoe.ap_tn}</strong>
            <span
              className="extreme-val"
              style={{ color: getAqiLevel(highestAmphoe.pm25).color }}
            >
              {highestAmphoe.pm25.toFixed(1)} µg/m³
            </span>
          </button>
        )}

        {lowestAmphoe && (
          <button
            type="button"
            className="extreme-box"
            onClick={() => {
              setSearch('')
              onSelectAmphoe(lowestAmphoe.ap_idn)
            }}
          >
            <span className="mini-stat-label">อำเภอค่าฝุ่นต่ำสุด</span>
            <strong className="extreme-name">อ.{lowestAmphoe.ap_tn}</strong>
            <span
              className="extreme-val"
              style={{ color: getAqiLevel(lowestAmphoe.pm25).color }}
            >
              {lowestAmphoe.pm25.toFixed(1)} µg/m³
            </span>
          </button>
        )}

        {highestTambon && (
          <button
            type="button"
            className="extreme-box"
            onClick={() =>
              onOpenOnMap({
                amphoeId: highestTambon.ap_idn,
                tambonId: highestTambon.tb_idn,
              })
            }
          >
            <span className="mini-stat-label">ตำบลค่าฝุ่นสูงสุด</span>
            <strong className="extreme-name">
              ต.{highestTambon.tb_tn} (อ.{highestTambon.ap_tn})
            </strong>
            <span
              className="extreme-val"
              style={{ color: getAqiLevel(highestTambon.pm25).color }}
            >
              {highestTambon.pm25.toFixed(1)} µg/m³
            </span>
          </button>
        )}

        {lowestTambon && (
          <button
            type="button"
            className="extreme-box"
            onClick={() =>
              onOpenOnMap({
                amphoeId: lowestTambon.ap_idn,
                tambonId: lowestTambon.tb_idn,
              })
            }
          >
            <span className="mini-stat-label">ตำบลค่าฝุ่นต่ำสุด</span>
            <strong className="extreme-name">
              ต.{lowestTambon.tb_tn} (อ.{lowestTambon.ap_tn})
            </strong>
            <span
              className="extreme-val"
              style={{ color: getAqiLevel(lowestTambon.pm25).color }}
            >
              {lowestTambon.pm25.toFixed(1)} µg/m³
            </span>
          </button>
        )}
      </section>

      {/* 3. Drill-Down List: 22 Amphoes -> Click card to view Tambons inside */}
      <section aria-label="รายการพื้นที่">
        <div className="list-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            {selectedAmphoe ? (
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearch('')
                    onSelectAmphoe(null)
                  }}
                >
                  <ArrowLeft size={14} />
                  กลับหน้ารวมอำเภอ
                </button>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                    ตำบลใน อ.{selectedAmphoe.ap_tn} ({visibleTambons.length})
                  </h2>
                  <span className="subtle-meta">
                    ค่าเฉลี่ยอำเภอ {selectedAmphoe.pm25.toFixed(1)} µg/m³ • คลิกการ์ดตำบลเพื่อดูบนแผนที่
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    onOpenOnMap({ amphoeId: selectedAmphoe.ap_idn, tambonId: null })
                  }
                >
                  <Navigation size={13} />
                  ดูบนแผนที่
                </button>
              </>
            ) : (
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
                  รายการอำเภอในจังหวัดศรีสะเกษ ({visibleAmphoes.length})
                </h2>
                <span className="subtle-meta">
                  กดเลือกการ์ดอำเภอเพื่อดูรายการตำบลภายในอำเภอนั้นๆ
                </span>
              </div>
            )}
          </div>

          <div className="list-controls">
            <div className="search-box-inline">
              <Search size={14} color="#64748b" />
              <input
                type="text"
                placeholder={selectedAmphoe ? 'ค้นหาชื่อตำบล...' : 'ค้นหาชื่ออำเภอ...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <ArrowUpDown size={14} color="#64748b" />
              <select
                className="filter-select"
                style={{ width: 'auto', height: '36px', fontSize: '0.82rem' }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="เรียงลำดับ"
              >
                <option value="pm-desc">PM2.5 สูง → ต่ำ</option>
                <option value="pm-asc">PM2.5 ต่ำ → สูง</option>
                <option value="name-asc">ชื่อ ก → ฮ</option>
              </select>
            </div>
          </div>
        </div>

        {!selectedAmphoe ? (
          <div className="cards-grid">
            {visibleAmphoes.map((amp) => {
              const aqi = getAqiLevel(amp.pm25)
              const pct = Math.min(100, (amp.pm25 / 75) * 100)
              const tambonCount = dataset.tambons.filter(
                (t) => t.ap_idn === amp.ap_idn
              ).length
              const sensorCount = sensorCountByAmphoe.get(amp.ap_idn) ?? 0

              return (
                <button
                  key={amp.ap_idn}
                  type="button"
                  className="pm-card pm-card-clickable"
                  onClick={() => {
                    setSearch('')
                    onSelectAmphoe(amp.ap_idn)
                  }}
                >
                  <div className="pm-card-top">
                    <div>
                      <h3 className="pm-card-title">อ.{amp.ap_tn}</h3>
                      <p className="pm-card-sub">
                        {tambonCount} ตำบล •{' '}
                        {sensorCount > 0 ? (
                          <span style={{ color: '#0f766e', fontWeight: 600 }}>
                            <Radio size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                            เซนเซอร์ {sensorCount} จุด
                          </span>
                        ) : (
                          <span style={{ color: '#92400e' }}>
                            <Satellite size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                            ดาวเทียม 100%
                          </span>
                        )}
                      </p>
                    </div>
                    <span
                      className="aqi-badge"
                      style={{
                        background: aqi.badgeBg,
                        color: aqi.badgeText,
                        border: `1px solid ${aqi.borderColor}`,
                      }}
                    >
                      {aqi.labelTh}
                    </span>
                  </div>

                  <div className="pm-card-metric">
                    <div>
                      <span className="pm-value-lg" style={{ color: aqi.color }}>
                        {amp.pm25.toFixed(1)}
                      </span>
                      <span className="pm-unit">µg/m³</span>
                    </div>
                    <div className="subtle-meta" style={{ textAlign: 'right' }}>
                      เฉลี่ย 24 ชม.
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {amp.pm25Avg24hr.toFixed(1)} µg/m³
                      </div>
                    </div>
                  </div>

                  <div className="pm-progress-track">
                    <div
                      className="pm-progress-fill"
                      style={{ width: `${pct}%`, background: aqi.color }}
                    />
                  </div>

                  <div className="card-drill-hint">
                    <span>กดเพื่อดูรายการ {tambonCount} ตำบล</span>
                    <ChevronRight size={14} />
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="cards-grid">
            {visibleTambons.map((tb) => {
              const aqi = getAqiLevel(tb.pm25)
              const pct = Math.min(100, (tb.pm25 / 75) * 100)
              const sensorCount = sensorCountByTambon.get(tb.tb_idn) ?? 0

              return (
                <button
                  key={tb.tb_idn}
                  type="button"
                  className="pm-card pm-card-clickable"
                  onClick={() =>
                    onOpenOnMap({ amphoeId: tb.ap_idn, tambonId: tb.tb_idn })
                  }
                >
                  <div className="pm-card-top">
                    <div>
                      <h3 className="pm-card-title">ต.{tb.tb_tn}</h3>
                      <p className="pm-card-sub">
                        รหัส {tb.tb_idn} •{' '}
                        {sensorCount > 0 ? (
                          <span style={{ color: '#0f766e', fontWeight: 600 }}>
                            มีจุดติดตั้งเซนเซอร์ {sensorCount} จุด
                          </span>
                        ) : (
                          <span>โมเดลดาวเทียม GISTDA</span>
                        )}
                      </p>
                    </div>
                    <span
                      className="aqi-badge"
                      style={{
                        background: aqi.badgeBg,
                        color: aqi.badgeText,
                        border: `1px solid ${aqi.borderColor}`,
                      }}
                    >
                      {aqi.labelTh}
                    </span>
                  </div>

                  <div className="pm-card-metric">
                    <div>
                      <span className="pm-value-lg" style={{ color: aqi.color }}>
                        {tb.pm25.toFixed(1)}
                      </span>
                      <span className="pm-unit">µg/m³</span>
                    </div>
                    <div className="subtle-meta" style={{ textAlign: 'right' }}>
                      เฉลี่ย 24 ชม.
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {tb.pm25Avg24hr.toFixed(1)} µg/m³
                      </div>
                    </div>
                  </div>

                  <div className="pm-progress-track">
                    <div
                      className="pm-progress-fill"
                      style={{ width: `${pct}%`, background: aqi.color }}
                    />
                  </div>

                  <div className="card-drill-hint">
                    <span>เปิดดูตำแหน่งบนแผนที่</span>
                    <Navigation size={13} />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}
