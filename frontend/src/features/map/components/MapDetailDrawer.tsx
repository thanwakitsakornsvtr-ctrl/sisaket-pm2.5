import { ChevronRight, Clock, Radio, Satellite, TrendingUp, X } from 'lucide-react'
import { formatGistdaTimestamp } from '../../../components/agency/GistdaHourlyLineChart'
import { TrendSparkline } from '../../../components/TrendSparkline'
import type {
  AdminLevel,
  AmphoePm25,
  GistdaForecastPayload,
  GistdaHourlyRange,
  GistdaMapSnapshotPayload,
  GroundSensorSite,
  LocationSelection,
  OpenMeteoComparison,
  SisaketDataset,
  TambonPm25,
} from '../../../types/pm25'
import { getAqiLevel } from '../../../utils/aqi'

interface HistoryDrawerContext {
  recordedAt: string
  summary: GistdaMapSnapshotPayload['summary'] | null
  snapLoading: boolean
  range: GistdaHourlyRange
}

interface MapDetailDrawerProps {
  dataset: SisaketDataset
  selectedAmphoe?: AmphoePm25
  selectedTambon?: TambonPm25
  sensorsInSelection: GroundSensorSite[]
  districtTambons: TambonPm25[]
  openMeteo: OpenMeteoComparison | null
  openMeteoLoading: boolean
  gistdaForecast?: GistdaForecastPayload | null
  gistdaForecastLoading?: boolean
  selection: LocationSelection
  onChangeSelection: (next: LocationSelection) => void
  onZoomToProvince: () => void
  onClose: () => void
  historyContext?: HistoryDrawerContext | null
  onOpenLineChart?: (params: {
    level: AdminLevel
    area: string
    range: GistdaHourlyRange
  }) => void
}

export function MapDetailDrawer({
  dataset,
  selectedAmphoe,
  selectedTambon,
  sensorsInSelection,
  districtTambons,
  openMeteo,
  openMeteoLoading,
  gistdaForecast = null,
  gistdaForecastLoading = false,
  selection,
  onChangeSelection,
  onZoomToProvince,
  onClose,
  historyContext = null,
  onOpenLineChart,
}: MapDetailDrawerProps) {
  const activeMetric = selectedTambon
    ? {
        level: 'tambon' as AdminLevel,
        code: String(selectedTambon.tb_idn),
        levelLabel: 'ระดับตำบล',
        title: `ต.${selectedTambon.tb_tn}`,
        subtitle: `อ.${selectedTambon.ap_tn} • จ.ศรีสะเกษ (${selectedTambon.tb_idn})`,
        pm25: selectedTambon.pm25,
        avg24: selectedTambon.pm25Avg24hr,
      }
    : selectedAmphoe
      ? {
          level: 'amphoe' as AdminLevel,
          code: String(selectedAmphoe.ap_idn),
          levelLabel: 'ระดับอำเภอ',
          title: `อ.${selectedAmphoe.ap_tn}`,
          subtitle: `จ.ศรีสะเกษ (${selectedAmphoe.ap_idn})`,
          pm25: selectedAmphoe.pm25,
          avg24: selectedAmphoe.pm25Avg24hr,
        }
      : {
          level: 'province' as AdminLevel,
          code: String(dataset.province.pv_idn),
          levelLabel: 'ระดับจังหวัด',
          title: `จ.${dataset.province.pv_tn}`,
          subtitle: '22 อำเภอ • 206 ตำบล',
          pm25: dataset.province.pm25,
          avg24: dataset.province.pm25Avg24hr,
        }

  const activeAqi = getAqiLevel(activeMetric.pm25)
  const camsCurrent = openMeteo?.currentPm25 ?? null
  const currentFmt =
    historyContext && historyContext.recordedAt
      ? formatGistdaTimestamp(historyContext.recordedAt)
      : null

  return (
    <aside className="map-inspector-panel section-stack" aria-label="รายละเอียดพื้นที่และจุดวัดจริง">
      <div className="card-header-row">
        <span
          className="aqi-badge"
          style={{
            background: activeAqi.badgeBg,
            color: activeAqi.badgeText,
            border: `1px solid ${activeAqi.borderColor}`,
          }}
        >
          {activeMetric.levelLabel} • {activeAqi.labelTh}
        </span>
        <button
          type="button"
          className="btn btn-icon btn-sm"
          onClick={onClose}
          aria-label="ซ่อนแผงข้อมูลพื้นที่"
        >
          <X size={15} />
        </button>
      </div>

      {historyContext && (
        <div className="gistda-drawer-time-banner tabular-nums">
          <div className="card-header-row">
            <span className="gistda-map-time-title">
              <Clock size={14} style={{ color: 'var(--accent-primary)' }} />
              {currentFmt ? currentFmt.fullLabel : 'กำลังโหลดเวลา...'}
            </span>
            {historyContext.snapLoading && (
              <span className="subtle-meta" style={{ fontSize: '0.74rem' }}>
                กำลังโหลด...
              </span>
            )}
          </div>
          {historyContext.summary && (
            <div className="gistda-map-minmax" style={{ marginTop: '4px' }}>
              <span>
                สูงสุด: <strong>{historyContext.summary.maxNameTh || '-'}</strong> (
                {historyContext.summary.maxPm25?.toFixed(1) ?? '—'})
              </span>
              <span>
                ต่ำสุด: <strong>{historyContext.summary.minNameTh || '-'}</strong> (
                {historyContext.summary.minPm25?.toFixed(1) ?? '—'})
              </span>
              <span>
                เกินเกณฑ์ 37.5: <strong>{historyContext.summary.exceedAmphoeCount}</strong>/
                {historyContext.summary.amphoeCount} อ.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Breadcrumb */}
      <nav
        aria-label="ลำดับพื้นที่"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          flexWrap: 'wrap',
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
        }}
      >
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ minHeight: '24px', padding: '0 4px', color: 'var(--accent-primary)' }}
          onClick={onZoomToProvince}
        >
          จ.ศรีสะเกษ
        </button>
        {selectedAmphoe && (
          <>
            <ChevronRight size={12} />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{
                minHeight: '24px',
                padding: '0 4px',
                color: selectedTambon ? 'var(--accent-primary)' : 'var(--text-primary)',
              }}
              onClick={() =>
                onChangeSelection({
                  ...selection,
                  amphoeId: selectedAmphoe.ap_idn,
                  tambonId: null,
                })
              }
            >
              อ.{selectedAmphoe.ap_tn}
            </button>
          </>
        )}
        {selectedTambon && (
          <>
            <ChevronRight size={12} />
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              ต.{selectedTambon.tb_tn}
            </span>
          </>
        )}
      </nav>

      <div>
        <h3 className="section-title">{activeMetric.title}</h3>
        <div className="subtle-meta tabular-nums">{activeMetric.subtitle}</div>
      </div>

      {/* GISTDA + Open-Meteo Comparison */}
      <div
        style={{
          background: 'var(--bg-inset)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          padding: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.76rem',
            color: 'var(--accent-primary)',
            fontWeight: 700,
            marginBottom: '6px',
          }}
        >
          <Satellite size={13} />
          {historyContext
            ? 'ข้อมูลย้อนหลังดาวเทียม GISTDA'
            : 'ประมาณการจากดาวเทียม GISTDA'}
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <div>
            <span
              className="tabular-nums"
              style={{ fontSize: '1.9rem', fontWeight: 800, color: activeAqi.color, lineHeight: 1.1 }}
            >
              {activeMetric.pm25.toFixed(1)}
            </span>
            <span className="pm-unit">µg/m³</span>
          </div>
          <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            เฉลี่ย 24 ชม.
            <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {activeMetric.avg24.toFixed(1)} µg/m³
            </div>
          </div>
        </div>

        {!historyContext && (
          <>
            <div
              style={{
                marginTop: '8px',
                paddingTop: '8px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.8rem',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>แบบจำลอง Open-Meteo CAMS:</span>
              <strong className="tabular-nums" style={{ color: '#0f766e' }}>
                {openMeteoLoading
                  ? 'กำลังโหลด...'
                  : camsCurrent !== null
                    ? `${camsCurrent.toFixed(1)} µg/m³`
                    : 'ยังไม่มีข้อมูล'}
              </strong>
            </div>

            {gistdaForecast && gistdaForecast.hourly.length >= 2 ? (
              <div style={{ marginTop: '8px' }}>
                <TrendSparkline
                  hourly={gistdaForecast.hourly}
                  gistdaValue={activeMetric.pm25}
                  height={72}
                />
              </div>
            ) : gistdaForecastLoading ? (
              <div className="subtle-meta" style={{ marginTop: '8px', fontSize: '0.76rem' }}>
                กำลังโหลดกราฟแนวโน้ม GISTDA...
              </div>
            ) : null}
          </>
        )}

        {onOpenLineChart && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ width: '100%', minHeight: '32px', fontSize: '0.78rem', marginTop: '10px' }}
            onClick={() =>
              onOpenLineChart({
                level: activeMetric.level,
                area: activeMetric.code,
                range: historyContext?.range ?? '48h',
              })
            }
          >
            <TrendingUp size={13} />
            ดูกราฟเส้นรายชั่วโมงพื้นที่นี้
          </button>
        )}
      </div>

      {/* Ground Sensors */}
      <div>
        <div
          style={{
            fontSize: '0.84rem',
            fontWeight: 700,
            marginBottom: '6px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Radio size={14} style={{ color: 'var(--status-success)' }} />
          เครื่องวัดภาคพื้นดินในพื้นที่ ({sensorsInSelection.length})
        </div>

        {sensorsInSelection.length === 0 ? (
          <div className="trust-note-box">
            พื้นที่นี้ยังไม่มีเครื่องวัดภาคพื้นดิน ค่าที่แสดงมาจากโมเดลดาวเทียม GISTDA
          </div>
        ) : (
          <div className="inspector-tambon-list" style={{ maxHeight: '132px' }}>
            {sensorsInSelection.map((site) => (
              <div
                key={site.id}
                style={{
                  fontSize: '0.78rem',
                  background: 'var(--status-success-subtle)',
                  border: '1px solid var(--status-success-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '6px 8px',
                }}
              >
                <div style={{ fontWeight: 700 }}>
                  [{site.network}] {site.nameTh}
                </div>
                <div className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem' }}>
                  {site.tambonNameTh ? `ต.${site.tambonNameTh} ` : ''}
                  {site.amphoeNameTh ? `อ.${site.amphoeNameTh}` : ''} • ({site.lat.toFixed(3)}, {site.lng.toFixed(3)})
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Drill-down Tambon or Top 5 Amphoe */}
      {selectedAmphoe ? (
        <div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
            <span>ตำบลใน อ.{selectedAmphoe.ap_tn} ({districtTambons.length})</span>
            <span className="subtle-meta">µg/m³</span>
          </div>
          <div className="inspector-tambon-list">
            {districtTambons.map((tb) => {
              const tbAqi = getAqiLevel(tb.pm25)
              const isActive = selection.tambonId === tb.tb_idn
              return (
                <button
                  key={tb.tb_idn}
                  type="button"
                  className={`inspector-tambon-item ${isActive ? 'active' : ''}`}
                  onClick={() =>
                    onChangeSelection({
                      ...selection,
                      amphoeId: tb.ap_idn,
                      tambonId: tb.tb_idn,
                    })
                  }
                >
                  <span className="truncate">ต.{tb.tb_tn}</span>
                  <span className="tabular-nums" style={{ fontWeight: 700, color: tbAqi.color }}>
                    {tb.pm25.toFixed(1)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: '4px' }}>
            5 อำเภอค่าฝุ่นสูงสุด
          </div>
          <div className="inspector-tambon-list">
            {[...dataset.amphoes]
              .sort((a, b) => b.pm25 - a.pm25)
              .slice(0, 5)
              .map((a) => {
                const aAqi = getAqiLevel(a.pm25)
                return (
                  <button
                    key={a.ap_idn}
                    type="button"
                    className="inspector-tambon-item"
                    onClick={() =>
                      onChangeSelection({
                        ...selection,
                        amphoeId: a.ap_idn,
                        tambonId: null,
                      })
                    }
                  >
                    <span className="truncate">อ.{a.ap_tn}</span>
                    <span className="tabular-nums" style={{ fontWeight: 700, color: aAqi.color }}>
                      {a.pm25.toFixed(1)}
                    </span>
                  </button>
                )
              })}
          </div>
        </div>
      )}
    </aside>
  )
}
