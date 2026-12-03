import { useMemo, useState } from 'react'
import {
  ArrowUpDown,
  ChevronRight,
  Layers,
  MapPin,
  Navigation,
  ShieldAlert,
} from 'lucide-react'
import { ENV } from '../config/env'
import type {
  AdminLevel,
  AmphoePm25,
  AqiLevelKey,
  LocationSelection,
  SimulationConfig,
  SisaketDataset,
  TambonPm25,
} from '../types/pm25'
import { AQI_LEVELS, applySimulation, getAqiLevel } from '../utils/aqi'

interface CardListPageProps {
  dataset: SisaketDataset
  selection: LocationSelection
  simulation: SimulationConfig
  onChangeSelection: (next: LocationSelection) => void
  onOpenOnMap: (target: { amphoeId: number | null; tambonId: number | null }) => void
}

type SortOption = 'pm-desc' | 'pm-asc' | 'name-asc'

export function CardListPage({
  dataset,
  selection,
  simulation,
  onChangeSelection,
  onOpenOnMap,
}: CardListPageProps) {
  const [viewLevel, setViewLevel] = useState<Exclude<AdminLevel, 'province'>>('amphoe')
  const [aqiFilter, setAqiFilter] = useState<AqiLevelKey | 'all'>('all')
  const [sortBy, setSortBy] = useState<SortOption>('pm-desc')

  // Automatically display tambon cards if a tambon is specifically chosen
  const activeLevel: Exclude<AdminLevel, 'province'> =
    selection.tambonId !== null ? 'tambon' : viewLevel

  const provincePm = applySimulation(dataset.province.pm25, simulation)
  const provinceAvg24 = applySimulation(dataset.province.pm25Avg24hr, simulation)
  const provinceAqi = getAqiLevel(provincePm)

  const amphoeStats = useMemo(() => {
    const items = dataset.amphoes.map((a) => ({
      ...a,
      simPm25: applySimulation(a.pm25, simulation),
      simAvg24: applySimulation(a.pm25Avg24hr, simulation),
    }))
    const sorted = [...items].sort((a, b) => b.simPm25 - a.simPm25)
    return {
      items,
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
    }
  }, [dataset.amphoes, simulation])

  const tambonStats = useMemo(() => {
    const items = dataset.tambons.map((t) => ({
      ...t,
      simPm25: applySimulation(t.pm25, simulation),
      simAvg24: applySimulation(t.pm25Avg24hr, simulation),
    }))
    const sorted = [...items].sort((a, b) => b.simPm25 - a.simPm25)
    return {
      items,
      highest: sorted[0],
      lowest: sorted[sorted.length - 1],
    }
  }, [dataset.tambons, simulation])

  const query = selection.searchQuery.trim().toLowerCase()

  const displayedAmphoes = useMemo(() => {
    return amphoeStats.items
      .filter((a) => {
        if (selection.amphoeId !== null && a.ap_idn !== selection.amphoeId) {
          return false
        }
        if (
          query &&
          !a.ap_tn.toLowerCase().includes(query) &&
          !a.ap_en.toLowerCase().includes(query)
        ) {
          return false
        }
        if (aqiFilter !== 'all' && getAqiLevel(a.simPm25).key !== aqiFilter) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'pm-desc') return b.simPm25 - a.simPm25
        if (sortBy === 'pm-asc') return a.simPm25 - b.simPm25
        return a.ap_tn.localeCompare(b.ap_tn, 'th')
      })
  }, [amphoeStats.items, selection.amphoeId, query, aqiFilter, sortBy])

  const displayedTambons = useMemo(() => {
    return tambonStats.items
      .filter((t) => {
        if (selection.amphoeId !== null && t.ap_idn !== selection.amphoeId) {
          return false
        }
        if (selection.tambonId !== null && t.tb_idn !== selection.tambonId) {
          return false
        }
        if (
          query &&
          !t.tb_tn.toLowerCase().includes(query) &&
          !t.tb_en.toLowerCase().includes(query) &&
          !t.ap_tn.toLowerCase().includes(query)
        ) {
          return false
        }
        if (aqiFilter !== 'all' && getAqiLevel(t.simPm25).key !== aqiFilter) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'pm-desc') return b.simPm25 - a.simPm25
        if (sortBy === 'pm-asc') return a.simPm25 - b.simPm25
        return a.tb_tn.localeCompare(b.tb_tn, 'th')
      })
  }, [
    tambonStats.items,
    selection.amphoeId,
    selection.tambonId,
    query,
    aqiFilter,
    sortBy,
  ])

  const selectedAmphoeObj: AmphoePm25 | undefined = dataset.amphoes.find(
    (a) => a.ap_idn === selection.amphoeId
  )
  const selectedTambonObj: TambonPm25 | undefined = dataset.tambons.find(
    (t) => t.tb_idn === selection.tambonId
  )

  return (
    <main className="page-container">
      {/* Province Summary Hero */}
      <section className="province-hero" aria-label="สรุปค่า PM2.5 จังหวัดศรีสะเกษ">
        <div className="hero-main">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                flexWrap: 'wrap',
                marginBottom: '0.45rem',
              }}
            >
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
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                รหัสจังหวัด {ENV.province.code} • GISTDA Satellite + Ground Fusion
              </span>
            </div>
            <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.45rem' }}>
              จังหวัด{dataset.province.pv_tn} ({dataset.province.pv_en})
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {provinceAqi.adviceTh}
            </p>
          </div>

          <div className="hero-pm-row">
            <div>
              <span
                className="hero-pm-value"
                style={{ color: provinceAqi.color }}
              >
                {provincePm.toFixed(1)}
              </span>
              <span className="pm-unit">µg/m³ (ค่าเฉลี่ยจังหวัด)</span>
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              เฉลี่ย 24 ชม.: <strong>{provinceAvg24.toFixed(1)} µg/m³</strong>
            </div>
          </div>
        </div>

        <div className="hero-stats-grid">
          <div className="mini-stat-box">
            <div className="mini-stat-label">อำเภอค่าฝุ่นสูงสุด</div>
            <div className="mini-stat-val">
              อ.{amphoeStats.highest?.ap_tn}{' '}
              <span style={{ color: getAqiLevel(amphoeStats.highest?.simPm25 ?? 0).color }}>
                ({amphoeStats.highest?.simPm25.toFixed(1)} µg/m³)
              </span>
            </div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">อำเภอค่าฝุ่นต่ำสุด</div>
            <div className="mini-stat-val">
              อ.{amphoeStats.lowest?.ap_tn}{' '}
              <span style={{ color: getAqiLevel(amphoeStats.lowest?.simPm25 ?? 0).color }}>
                ({amphoeStats.lowest?.simPm25.toFixed(1)} µg/m³)
              </span>
            </div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">ตำบลค่าฝุ่นสูงสุด</div>
            <div className="mini-stat-val">
              ต.{tambonStats.highest?.tb_tn} (อ.{tambonStats.highest?.ap_tn}){' '}
              <span style={{ color: getAqiLevel(tambonStats.highest?.simPm25 ?? 0).color }}>
                {tambonStats.highest?.simPm25.toFixed(1)}
              </span>
            </div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">ตำบลค่าฝุ่นต่ำสุด</div>
            <div className="mini-stat-val">
              ต.{tambonStats.lowest?.tb_tn} (อ.{tambonStats.lowest?.ap_tn}){' '}
              <span style={{ color: getAqiLevel(tambonStats.lowest?.simPm25 ?? 0).color }}>
                {tambonStats.lowest?.simPm25.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Active Breadcrumb */}
      {(selectedAmphoeObj || selectedTambonObj) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.6rem',
            background: '#e0f2fe',
            border: '1px solid #bae6fd',
            borderRadius: '12px',
            padding: '0.6rem 1rem',
            marginBottom: '1rem',
            fontSize: '0.85rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <MapPin size={15} color="#0369a1" />
            <strong>พื้นที่ที่เลือก:</strong>
            <span>จ.ศรีสะเกษ</span>
            {selectedAmphoeObj && (
              <>
                <ChevronRight size={14} />
                <span>อ.{selectedAmphoeObj.ap_tn}</span>
              </>
            )}
            {selectedTambonObj && (
              <>
                <ChevronRight size={14} />
                <span>ต.{selectedTambonObj.tb_tn}</span>
              </>
            )}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              onOpenOnMap({
                amphoeId: selection.amphoeId,
                tambonId: selection.tambonId,
              })
            }
          >
            <Navigation size={14} />
            ซูมดูพื้นที่นี้บนแผนที่
          </button>
        </div>
      )}

      {/* Toolbar: Level switcher, AQI filter, Sort */}
      <div className="cards-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="level-tabs" role="tablist">
            <button
              type="button"
              className={`level-tab ${activeLevel === 'amphoe' ? 'active' : ''}`}
              onClick={() => {
                setViewLevel('amphoe')
                if (selection.tambonId !== null) {
                  onChangeSelection({ ...selection, tambonId: null })
                }
              }}
            >
              <Layers size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              ระดับอำเภอ ({displayedAmphoes.length})
            </button>
            <button
              type="button"
              className={`level-tab ${activeLevel === 'tambon' ? 'active' : ''}`}
              onClick={() => setViewLevel('tambon')}
            >
              <MapPin size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              ระดับตำบล ({displayedTambons.length})
            </button>
          </div>

          <div className="aqi-filter-pills">
            <button
              type="button"
              className={`aqi-pill ${aqiFilter === 'all' ? 'active' : ''}`}
              onClick={() => setAqiFilter('all')}
            >
              ทุกระดับ
            </button>
            {AQI_LEVELS.map((lvl) => (
              <button
                key={lvl.key}
                type="button"
                className={`aqi-pill ${aqiFilter === lvl.key ? 'active' : ''}`}
                style={
                  aqiFilter === lvl.key
                    ? { background: lvl.color, borderColor: lvl.color, color: '#fff' }
                    : undefined
                }
                onClick={() => setAqiFilter(lvl.key)}
              >
                {lvl.labelTh}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <ArrowUpDown size={14} color="#64748b" />
          <select
            className="filter-select"
            style={{ width: 'auto', height: '34px', fontSize: '0.82rem' }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="เรียงลำดับข้อมูล"
          >
            <option value="pm-desc">PM2.5 สูง → ต่ำ</option>
            <option value="pm-asc">PM2.5 ต่ำ → สูง</option>
            <option value="name-asc">ชื่อ ก → ฮ</option>
          </select>
        </div>
      </div>

      {/* Cards Grid */}
      {activeLevel === 'amphoe' ? (
        displayedAmphoes.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="cards-grid">
            {displayedAmphoes.map((amp) => {
              const aqi = getAqiLevel(amp.simPm25)
              const pct = Math.min(100, (amp.simPm25 / 75) * 100)
              const tambonCount = dataset.tambons.filter(
                (t) => t.ap_idn === amp.ap_idn
              ).length
              return (
                <article key={amp.ap_idn} className="pm-card">
                  <div className="pm-card-top">
                    <div>
                      <h3 className="pm-card-title">อ.{amp.ap_tn}</h3>
                      <p className="pm-card-sub">
                        {amp.ap_en} • รหัส {amp.ap_idn} • {tambonCount} ตำบล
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
                        {amp.simPm25.toFixed(1)}
                      </span>
                      <span className="pm-unit">µg/m³</span>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      เฉลี่ย 24 ชม.
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {amp.simAvg24.toFixed(1)} µg/m³
                      </div>
                    </div>
                  </div>

                  <div className="pm-progress-track">
                    <div
                      className="pm-progress-fill"
                      style={{ width: `${pct}%`, background: aqi.color }}
                    />
                  </div>

                  <div className="pm-card-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        onChangeSelection({
                          ...selection,
                          amphoeId: amp.ap_idn,
                          tambonId: null,
                        })
                        setViewLevel('tambon')
                      }}
                    >
                      ดู {tambonCount} ตำบล
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        onOpenOnMap({ amphoeId: amp.ap_idn, tambonId: null })
                      }
                    >
                      <Navigation size={13} />
                      ดูบนแผนที่
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : displayedTambons.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="cards-grid">
          {displayedTambons.map((tb) => {
            const aqi = getAqiLevel(tb.simPm25)
            const pct = Math.min(100, (tb.simPm25 / 75) * 100)
            return (
              <article key={tb.tb_idn} className="pm-card">
                <div className="pm-card-top">
                  <div>
                    <h3 className="pm-card-title">ต.{tb.tb_tn}</h3>
                    <p className="pm-card-sub">
                      อ.{tb.ap_tn} ({tb.tb_en}) • รหัส {tb.tb_idn}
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
                      {tb.simPm25.toFixed(1)}
                    </span>
                    <span className="pm-unit">µg/m³</span>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    เฉลี่ย 24 ชม.
                    <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      {tb.simAvg24.toFixed(1)} µg/m³
                    </div>
                  </div>
                </div>

                <div className="pm-progress-track">
                  <div
                    className="pm-progress-fill"
                    style={{ width: `${pct}%`, background: aqi.color }}
                  />
                </div>

                <div className="pm-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      onOpenOnMap({ amphoeId: tb.ap_idn, tambonId: tb.tb_idn })
                    }
                  >
                    <Navigation size={13} />
                    เปิดตำแหน่งบนแผนที่
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </main>
  )
}

function EmptyState() {
  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid var(--border-subtle)',
        borderRadius: '14px',
        padding: '2.5rem 1rem',
        textAlign: 'center',
        color: 'var(--text-muted)',
      }}
    >
      <ShieldAlert size={32} style={{ marginBottom: '0.5rem', opacity: 0.6 }} />
      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
        ไม่พบข้อมูลที่ตรงกับเงื่อนไขตัวกรอง
      </div>
      <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
        ลองเปลี่ยนระดับคุณภาพอากาศ หรือกดปุ่มรีเซ็ตพื้นที่ด้านบน
      </div>
    </div>
  )
}
