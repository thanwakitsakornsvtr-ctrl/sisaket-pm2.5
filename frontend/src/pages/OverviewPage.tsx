import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  LayoutGrid,
  Navigation,
  Radio,
  Satellite,
  Search,
  Table2,
  X,
} from 'lucide-react'
import { TrendSparkline } from '../components/TrendSparkline'
import { EmptyState } from '../components/ui/PageState'
import type {
  AmphoePm25,
  GistdaForecastPayload,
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
  gistdaForecast?: GistdaForecastPayload | null
  gistdaForecastLoading?: boolean
  selectedAmphoeId: number | null
  onSelectAmphoe: (amphoeId: number | null) => void
  onOpenOnMap: (target: { amphoeId: number | null; tambonId: number | null }) => void
}

type SortOption = 'pm-desc' | 'pm-asc' | 'name-asc'
type ViewMode = 'cards' | 'table'

export function OverviewPage({
  dataset,
  groundSensors,
  openMeteo,
  openMeteoLoading,
  gistdaForecast = null,
  gistdaForecastLoading = false,
  selectedAmphoeId,
  onSelectAmphoe,
  onOpenOnMap,
}: OverviewPageProps) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortOption>('pm-desc')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')

  const provincePm = dataset.province.pm25
  const provinceAvg24 = dataset.province.pm25Avg24hr
  const provinceAqi = getAqiLevel(provincePm)

  const sensorCountByAmphoe = useMemo(() => {
    const m = new Map<number, number>()
    for (const s of groundSensors) {
      if (s.amphoeCode) m.set(s.amphoeCode, (m.get(s.amphoeCode) ?? 0) + 1)
    }
    return m
  }, [groundSensors])

  const sensorCountByTambon = useMemo(() => {
    const m = new Map<number, number>()
    for (const s of groundSensors) {
      if (s.tambonCode) m.set(s.tambonCode, (m.get(s.tambonCode) ?? 0) + 1)
    }
    return m
  }, [groundSensors])

  const tambonCountByAmphoe = useMemo(() => {
    const m = new Map<number, number>()
    for (const t of dataset.tambons) {
      m.set(t.ap_idn, (m.get(t.ap_idn) ?? 0) + 1)
    }
    return m
  }, [dataset.tambons])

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
      {/* 1. Top Pair: Province Summary + Cross-Model Verification */}
      <section className="overview-top-grid">
        <div className="simple-card province-summary-card">
          <div>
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
              <span className="subtle-meta tabular-nums">
                จ.ศรีสะเกษ • {dataset.amphoes.length} อำเภอ • {dataset.tambons.length} ตำบล
              </span>
            </div>

            <div style={{ marginTop: '12px' }}>
              <div className="subtle-meta" style={{ fontWeight: 600 }}>
                ค่า PM2.5 ภาพรวมจังหวัด (ดาวเทียม GISTDA)
              </div>
              <div className="hero-pm-row" style={{ marginTop: '4px' }}>
                <div>
                  <span className="hero-pm-value" style={{ color: provinceAqi.color }}>
                    {provincePm.toFixed(1)}
                  </span>
                  <span className="pm-unit">µg/m³</span>
                </div>
                <div className="subtle-meta tabular-nums">
                  เฉลี่ย 24 ชม.:{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {provinceAvg24.toFixed(1)} µg/m³
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <p className="advice-line">{provinceAqi.adviceTh}</p>
        </div>

        <div className="simple-card">
          <div className="card-header-row" style={{ marginBottom: '12px' }}>
            <h2 className="section-title">สอบทานข้ามแบบจำลอง &amp; พยากรณ์ 3 ชม. (GISTDA)</h2>
            <span className="subtle-meta">กราฟ GISTDA (SQLite) • เทียบ CAMS</span>
          </div>

          <div className="compare-metrics-row">
            <div className="compare-metric">
              <span className="compare-label">ดาวเทียม GISTDA</span>
              <strong className="tabular-nums" style={{ color: provinceAqi.color, fontSize: '1.08rem' }}>
                {provincePm.toFixed(1)} µg/m³
              </strong>
            </div>
            <div className="compare-metric">
              <span className="compare-label">Open-Meteo CAMS</span>
              <strong className="tabular-nums" style={{ color: '#0f766e', fontSize: '1.08rem' }}>
                {openMeteoLoading
                  ? 'กำลังโหลด...'
                  : camsCurrent !== null
                    ? `${camsCurrent.toFixed(1)} µg/m³`
                    : 'ยังไม่มีข้อมูล'}
              </strong>
            </div>
            <div className="compare-metric">
              <span className="compare-label">ส่วนต่าง (Δ)</span>
              <strong className="tabular-nums" style={{ fontSize: '1.08rem' }}>
                {modelDiff !== null
                  ? `${modelDiff >= 0 ? '+' : ''}${modelDiff.toFixed(1)} µg/m³`
                  : 'ยังไม่มีข้อมูล'}
              </strong>
            </div>
          </div>

          {gistdaForecast && gistdaForecast.hourly.length >= 2 ? (
            <TrendSparkline
              hourly={gistdaForecast.hourly}
              gistdaValue={provincePm}
              height={88}
            />
          ) : (
            <div className="subtle-meta" style={{ padding: '16px 0' }}>
              {gistdaForecastLoading
                ? 'กำลังโหลดกราฟแนวโน้มและพยากรณ์จาก GISTDA...'
                : 'ยังไม่มีข้อมูลอนุกรมเวลาจาก GISTDA เพียงพอ'}
            </div>
          )}
        </div>
      </section>

      {/* 2. Compact Metric Strip (Replaces 4 giant boxes) */}
      <section className="metric-strip" aria-label="สรุปพื้นที่ค่าฝุ่นสูงสุดและต่ำสุด">
        {highestAmphoe && (
          <button
            type="button"
            className="metric-strip-item"
            onClick={() => {
              setSearch('')
              onSelectAmphoe(highestAmphoe.ap_idn)
            }}
          >
            <span className="metric-strip-label">อำเภอค่าฝุ่นสูงสุด</span>
            <span
              className="metric-strip-value"
              style={{ color: getAqiLevel(highestAmphoe.pm25).color }}
            >
              {highestAmphoe.pm25.toFixed(1)} <small className="pm-unit">µg/m³</small>
            </span>
            <span className="metric-strip-meta truncate">อ.{highestAmphoe.ap_tn}</span>
          </button>
        )}

        {lowestAmphoe && (
          <button
            type="button"
            className="metric-strip-item"
            onClick={() => {
              setSearch('')
              onSelectAmphoe(lowestAmphoe.ap_idn)
            }}
          >
            <span className="metric-strip-label">อำเภอค่าฝุ่นต่ำสุด</span>
            <span
              className="metric-strip-value"
              style={{ color: getAqiLevel(lowestAmphoe.pm25).color }}
            >
              {lowestAmphoe.pm25.toFixed(1)} <small className="pm-unit">µg/m³</small>
            </span>
            <span className="metric-strip-meta truncate">อ.{lowestAmphoe.ap_tn}</span>
          </button>
        )}

        {highestTambon && (
          <button
            type="button"
            className="metric-strip-item"
            onClick={() =>
              onOpenOnMap({
                amphoeId: highestTambon.ap_idn,
                tambonId: highestTambon.tb_idn,
              })
            }
          >
            <span className="metric-strip-label">ตำบลค่าฝุ่นสูงสุด</span>
            <span
              className="metric-strip-value"
              style={{ color: getAqiLevel(highestTambon.pm25).color }}
            >
              {highestTambon.pm25.toFixed(1)} <small className="pm-unit">µg/m³</small>
            </span>
            <span className="metric-strip-meta truncate">
              ต.{highestTambon.tb_tn} (อ.{highestTambon.ap_tn})
            </span>
          </button>
        )}

        {lowestTambon && (
          <button
            type="button"
            className="metric-strip-item"
            onClick={() =>
              onOpenOnMap({
                amphoeId: lowestTambon.ap_idn,
                tambonId: lowestTambon.tb_idn,
              })
            }
          >
            <span className="metric-strip-label">ตำบลค่าฝุ่นต่ำสุด</span>
            <span
              className="metric-strip-value"
              style={{ color: getAqiLevel(lowestTambon.pm25).color }}
            >
              {lowestTambon.pm25.toFixed(1)} <small className="pm-unit">µg/m³</small>
            </span>
            <span className="metric-strip-meta truncate">
              ต.{lowestTambon.tb_tn} (อ.{lowestTambon.ap_tn})
            </span>
          </button>
        )}
      </section>

      {/* 3. Drill-Down List with View Switcher & Empty State */}
      <section aria-label="รายการพื้นที่">
        <div className="list-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {selectedAmphoe ? (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setSearch('')
                    onSelectAmphoe(null)
                  }}
                >
                  <ArrowLeft size={14} />
                  กลับหน้ารวมอำเภอ
                </button>
                <div>
                  <h2 className="section-title tabular-nums">
                    ตำบลใน อ.{selectedAmphoe.ap_tn} ({visibleTambons.length})
                  </h2>
                  <span className="subtle-meta tabular-nums">
                    ค่าเฉลี่ยอำเภอ {selectedAmphoe.pm25.toFixed(1)} µg/m³
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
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
                <h2 className="section-title tabular-nums">
                  รายการอำเภอในจังหวัดศรีสะเกษ ({visibleAmphoes.length})
                </h2>
                <span className="subtle-meta">
                  เลือกอำเภอเพื่อดูรายละเอียดรายตำบล
                </span>
              </div>
            )}
          </div>

          <div className="list-controls">
            <div className="search-box-inline">
              <Search size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                type="text"
                aria-label={selectedAmphoe ? 'ค้นหาชื่อตำบล' : 'ค้นหาชื่ออำเภอ'}
                placeholder={selectedAmphoe ? 'ค้นหาชื่อตำบล...' : 'ค้นหาชื่ออำเภอ...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: '24px', minWidth: '24px', padding: '0 2px' }}
                  onClick={() => setSearch('')}
                  aria-label="ล้างคำค้นหา"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <ArrowUpDown size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <select
                className="filter-select"
                style={{ width: 'auto', minHeight: '38px', fontSize: '0.86rem' }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="เรียงลำดับ"
              >
                <option value="pm-desc">PM2.5 สูง → ต่ำ</option>
                <option value="pm-asc">PM2.5 ต่ำ → สูง</option>
                <option value="name-asc">ชื่อ ก → ฮ</option>
              </select>
            </div>

            <div className="level-tabs" role="group" aria-label="รูปแบบการแสดงผล">
              <button
                type="button"
                className={`level-tab ${viewMode === 'cards' ? 'active' : ''}`}
                onClick={() => setViewMode('cards')}
                aria-label="แสดงแบบการ์ด"
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                className={`level-tab ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
                aria-label="แสดงแบบตาราง"
              >
                <Table2 size={14} />
              </button>
            </div>
          </div>
        </div>

        {!selectedAmphoe ? (
          visibleAmphoes.length === 0 ? (
            <EmptyState
              title="ไม่พบอำเภอที่ค้นหา"
              description={`ไม่มีอำเภอที่ตรงกับคำค้นหา “${search}”`}
              actionLabel="ล้างคำค้นหา"
              onAction={() => setSearch('')}
            />
          ) : viewMode === 'table' ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>อำเภอ</th>
                    <th>ระดับคุณภาพ</th>
                    <th className="num">PM2.5 (µg/m³)</th>
                    <th className="num">เฉลี่ย 24 ชม.</th>
                    <th className="num">เครื่องวัดพื้นดิน</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleAmphoes.map((amp) => {
                    const aqi = getAqiLevel(amp.pm25)
                    const sensorCount = sensorCountByAmphoe.get(amp.ap_idn) ?? 0
                    return (
                      <tr
                        key={amp.ap_idn}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          setSearch('')
                          onSelectAmphoe(amp.ap_idn)
                        }}
                      >
                        <td>
                          <strong>อ.{amp.ap_tn}</strong>
                          <div className="subtle-meta" style={{ fontSize: '0.78rem' }}>
                            {tambonCountByAmphoe.get(amp.ap_idn) ?? 0} ตำบล
                          </div>
                        </td>
                        <td>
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
                        </td>
                        <td className="num" style={{ fontWeight: 700, color: aqi.color }}>
                          {amp.pm25.toFixed(1)}
                        </td>
                        <td className="num">{amp.pm25Avg24hr.toFixed(1)}</td>
                        <td className="num">
                          {sensorCount > 0 ? `${sensorCount} จุด` : 'ดาวเทียม'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="cards-grid">
              {visibleAmphoes.map((amp) => {
                const aqi = getAqiLevel(amp.pm25)
                const tambonCount = tambonCountByAmphoe.get(amp.ap_idn) ?? 0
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
                      <div style={{ minWidth: 0 }}>
                        <h3 className="pm-card-title truncate">อ.{amp.ap_tn}</h3>
                        <p className="pm-card-sub tabular-nums">
                          {tambonCount} ตำบล •{' '}
                          {sensorCount > 0 ? (
                            <span style={{ color: 'var(--status-success)', fontWeight: 600 }}>
                              <Radio size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                              เครื่องวัด {sensorCount} จุด
                            </span>
                          ) : (
                            <span style={{ color: 'var(--status-warning)' }}>
                              <Satellite size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                              ประมาณการดาวเทียม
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
                      <div className="subtle-meta tabular-nums" style={{ textAlign: 'right' }}>
                        เฉลี่ย 24 ชม. {amp.pm25Avg24hr.toFixed(1)}
                      </div>
                    </div>

                    <div className="card-drill-hint">
                      <span>ดู {tambonCount} ตำบล</span>
                      <ChevronRight size={14} />
                    </div>
                  </button>
                )
              })}
            </div>
          )
        ) : visibleTambons.length === 0 ? (
          <EmptyState
            title="ไม่พบตำบลที่ค้นหา"
            description={`ไม่มีตำบลใน อ.${selectedAmphoe.ap_tn} ที่ตรงกับ “${search}”`}
            actionLabel="ล้างคำค้นหา"
            onAction={() => setSearch('')}
          />
        ) : viewMode === 'table' ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ตำบล</th>
                  <th>ระดับคุณภาพ</th>
                  <th className="num">PM2.5 (µg/m³)</th>
                  <th className="num">เฉลี่ย 24 ชม.</th>
                  <th className="num">เครื่องวัดพื้นดิน</th>
                </tr>
              </thead>
              <tbody>
                {visibleTambons.map((tb) => {
                  const aqi = getAqiLevel(tb.pm25)
                  const sensorCount = sensorCountByTambon.get(tb.tb_idn) ?? 0
                  return (
                    <tr
                      key={tb.tb_idn}
                      style={{ cursor: 'pointer' }}
                      onClick={() =>
                        onOpenOnMap({ amphoeId: tb.ap_idn, tambonId: tb.tb_idn })
                      }
                    >
                      <td>
                        <strong>ต.{tb.tb_tn}</strong>
                        <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
                          รหัส {tb.tb_idn}
                        </div>
                      </td>
                      <td>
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
                      </td>
                      <td className="num" style={{ fontWeight: 700, color: aqi.color }}>
                        {tb.pm25.toFixed(1)}
                      </td>
                      <td className="num">{tb.pm25Avg24hr.toFixed(1)}</td>
                      <td className="num">
                        {sensorCount > 0 ? `${sensorCount} จุด` : 'ดาวเทียม'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cards-grid">
            {visibleTambons.map((tb) => {
              const aqi = getAqiLevel(tb.pm25)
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
                    <div style={{ minWidth: 0 }}>
                      <h3 className="pm-card-title truncate">ต.{tb.tb_tn}</h3>
                      <p className="pm-card-sub tabular-nums">
                        {sensorCount > 0 ? (
                          <span style={{ color: 'var(--status-success)', fontWeight: 600 }}>
                            เครื่องวัด {sensorCount} จุด
                          </span>
                        ) : (
                          <span>ประมาณการดาวเทียม</span>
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
                    <div className="subtle-meta tabular-nums" style={{ textAlign: 'right' }}>
                      เฉลี่ย 24 ชม. {tb.pm25Avg24hr.toFixed(1)}
                    </div>
                  </div>

                  <div className="card-drill-hint">
                    <span>ดูตำแหน่งบนแผนที่</span>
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
