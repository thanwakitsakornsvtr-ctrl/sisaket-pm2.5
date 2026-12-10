import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, RefreshCw, Satellite } from 'lucide-react'
import {
  GistdaHourlyLineChart,
  formatGistdaTimestamp,
} from '../components/agency/GistdaHourlyLineChart'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../components/ui/PageState'
import { StatusBadge } from '../components/ui/StatusBadge'
import { agencyRepository } from '../services/agency/agencyRepository'
import { isAbortError } from '../services/client'
import type {
  AdminLevel,
  GistdaHourlyPayload,
  GistdaHourlyRange,
  SisaketDataset,
} from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

interface GistdaHistoryPageProps {
  dataset: SisaketDataset
  initialLevel?: AdminLevel
  initialAreaCode?: string
  initialRange?: GistdaHourlyRange
  onFilterChange?: (params: {
    level: AdminLevel
    area: string
    range: GistdaHourlyRange
  }) => void
}

const RANGE_OPTIONS: Array<{ key: GistdaHourlyRange; label: string }> = [
  { key: '24h', label: '24 ชม.' },
  { key: '48h', label: '48 ชม.' },
  { key: '7d', label: '7 วัน' },
  { key: 'all', label: 'ทั้งหมด' },
]

export function GistdaHistoryPage({
  dataset,
  initialLevel = 'province',
  initialAreaCode,
  initialRange = '48h',
  onFilterChange,
}: GistdaHistoryPageProps) {
  const provinceCode = String(dataset.province.pv_idn)

  const [level, setLevel] = useState<AdminLevel>(initialLevel)
  const [range, setRange] = useState<GistdaHourlyRange>(initialRange)

  const sortedAmphoes = useMemo(
    () =>
      [...dataset.amphoes].sort((a, b) =>
        a.ap_tn.localeCompare(b.ap_tn, 'th')
      ),
    [dataset.amphoes]
  )

  const [selectedAmphoeCode, setSelectedAmphoeCode] = useState<string>(() => {
    if (initialLevel === 'amphoe' && initialAreaCode) return initialAreaCode
    if (initialLevel === 'tambon' && initialAreaCode) {
      const matchTambon = dataset.tambons.find(
        (t) => String(t.tb_idn) === initialAreaCode
      )
      if (matchTambon) return String(matchTambon.ap_idn)
    }
    return sortedAmphoes[0] ? String(sortedAmphoes[0].ap_idn) : '3301'
  })

  const tambonsInAmphoe = useMemo(
    () =>
      dataset.tambons
        .filter((t) => String(t.ap_idn) === selectedAmphoeCode)
        .sort((a, b) => a.tb_tn.localeCompare(b.tb_tn, 'th')),
    [dataset.tambons, selectedAmphoeCode]
  )

  const [selectedTambonCode, setSelectedTambonCode] = useState<string>(() => {
    if (initialLevel === 'tambon' && initialAreaCode) return initialAreaCode
    return ''
  })

  // Keep selectedTambonCode valid when amphoe changes
  useEffect(() => {
    if (tambonsInAmphoe.length === 0) return
    const exists = tambonsInAmphoe.some(
      (t) => String(t.tb_idn) === selectedTambonCode
    )
    if (!exists) {
      setSelectedTambonCode(String(tambonsInAmphoe[0].tb_idn))
    }
  }, [tambonsInAmphoe, selectedTambonCode])

  const activeAreaCode =
    level === 'province'
      ? provinceCode
      : level === 'amphoe'
        ? selectedAmphoeCode
        : selectedTambonCode || String(tambonsInAmphoe[0]?.tb_idn ?? '')

  const [payload, setPayload] = useState<GistdaHourlyPayload | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [showAvg24h, setShowAvg24h] = useState<boolean>(true)
  const [showAllRows, setShowAllRows] = useState<boolean>(false)

  const fetchSeries = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeAreaCode) return
      setLoading(true)
      setError(null)
      try {
        const res = await agencyRepository.gistdaHourly(
          { level, areaCode: activeAreaCode, range },
          signal
        )
        setPayload(res)
        setSelectedIndex(null)
      } catch (err) {
        if (isAbortError(err)) return
        setError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดประวัติรายชั่วโมงจาก GISTDA ได้'
        )
      } finally {
        setLoading(false)
      }
    },
    [level, activeAreaCode, range]
  )

  useEffect(() => {
    const controller = new AbortController()
    void fetchSeries(controller.signal)
    return () => controller.abort()
  }, [fetchSeries])

  const onFilterChangeRef = useRef(onFilterChange)
  onFilterChangeRef.current = onFilterChange
  const lastEmittedFilterRef = useRef<string>('')

  useEffect(() => {
    if (!activeAreaCode) return
    const sig = `${level}:${activeAreaCode}:${range}`
    if (lastEmittedFilterRef.current === sig) return
    lastEmittedFilterRef.current = sig
    onFilterChangeRef.current?.({ level, area: activeAreaCode, range })
  }, [level, activeAreaCode, range])

  const handleSelectLevel = (nextLevel: AdminLevel) => {
    setLevel(nextLevel)
    setSelectedIndex(null)
    setShowAllRows(false)
  }

  const areaHeading = useMemo(() => {
    if (level === 'province') return `จังหวัด${dataset.province.pv_tn}`
    if (level === 'amphoe') {
      const a = sortedAmphoes.find((x) => String(x.ap_idn) === selectedAmphoeCode)
      return a ? `อำเภอ${a.ap_tn}` : payload?.areaNameTh || activeAreaCode
    }
    const t = tambonsInAmphoe.find((x) => String(x.tb_idn) === activeAreaCode)
    const a = sortedAmphoes.find((x) => String(x.ap_idn) === selectedAmphoeCode)
    if (t && a) return `ตำบล${t.tb_tn} • อำเภอ${a.ap_tn}`
    return payload?.areaNameTh || activeAreaCode
  }, [
    level,
    dataset.province.pv_tn,
    sortedAmphoes,
    selectedAmphoeCode,
    tambonsInAmphoe,
    activeAreaCode,
    payload?.areaNameTh,
  ])

  const handleExportCsv = () => {
    if (!payload || payload.points.length === 0) return
    const header = [
      'แหล่งข้อมูล',
      'ระดับ',
      'รหัสพื้นที่',
      'ชื่อพื้นที่',
      'วันเวลา(GISTDA)',
      'PM2.5_รายชั่วโมง(µg/m³)',
      'เฉลี่ย_24ชม(µg/m³)',
      'เกณฑ์คุณภาพอากาศ',
    ].join(',')

    const lines = payload.points.map((pt) => {
      const aqi = getAqiLevel(pt.pm25)
      return [
        'GISTDA',
        level,
        payload.areaCode,
        `"${areaHeading}"`,
        pt.recordedAt,
        pt.pm25.toFixed(2),
        pt.pm25Avg24h.toFixed(2),
        `"${aqi.labelTh}"`,
      ].join(',')
    })

    const csv = '\uFEFF' + [header, ...lines].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv; charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gistda-hourly-${level}-${payload.areaCode}-${range}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const points = payload?.points ?? []
  const summary = payload?.summary

  // Reverse chronological table rows with original chart index preserved
  const tableRows = useMemo(() => {
    const mapped = points.map((pt, idx) => {
      const prev = idx > 0 ? points[idx - 1] : null
      return {
        ...pt,
        chartIndex: idx,
        delta: prev ? pt.pm25 - prev.pm25 : null,
      }
    })
    return mapped.reverse()
  }, [points])

  const visibleRows = showAllRows ? tableRows : tableRows.slice(0, 24)

  const latestFmt = payload?.latestRecordedAt
    ? formatGistdaTimestamp(payload.latestRecordedAt)
    : null
  const maxFmt = summary?.maxAt ? formatGistdaTimestamp(summary.maxAt) : null
  const minFmt = summary?.minAt ? formatGistdaTimestamp(summary.minAt) : null

  return (
    <main className="page-container">
      {/* Toolbar: Level, Area, Range & Export */}
      <div className="list-toolbar">
        <div className="list-controls" style={{ flexWrap: 'wrap' }}>
          <div className="level-tabs" role="tablist" aria-label="เลือกระดับพื้นที่">
            {(['province', 'amphoe', 'tambon'] as const).map((lv) => (
              <button
                key={lv}
                type="button"
                role="tab"
                aria-selected={level === lv}
                className={`level-tab ${level === lv ? 'active' : ''}`}
                onClick={() => handleSelectLevel(lv)}
              >
                {lv === 'province'
                  ? 'ทั้งจังหวัด'
                  : lv === 'amphoe'
                    ? 'รายอำเภอ'
                    : 'รายตำบล'}
              </button>
            ))}
          </div>

          {level !== 'province' && (
            <select
              className="filter-select"
              style={{ width: 'auto', minHeight: '36px', fontSize: '0.86rem' }}
              value={selectedAmphoeCode}
              onChange={(e) => setSelectedAmphoeCode(e.target.value)}
              aria-label="เลือกอำเภอ"
            >
              {sortedAmphoes.map((a) => (
                <option key={a.ap_idn} value={String(a.ap_idn)}>
                  อ.{a.ap_tn}
                </option>
              ))}
            </select>
          )}

          {level === 'tambon' && (
            <select
              className="filter-select"
              style={{ width: 'auto', minHeight: '36px', fontSize: '0.86rem' }}
              value={activeAreaCode}
              onChange={(e) => setSelectedTambonCode(e.target.value)}
              aria-label="เลือกตำบล"
            >
              {tambonsInAmphoe.map((t) => (
                <option key={t.tb_idn} value={String(t.tb_idn)}>
                  ต.{t.tb_tn}
                </option>
              ))}
            </select>
          )}

          <div className="level-tabs" role="tablist" aria-label="เลือกช่วงเวลาย้อนหลัง">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={range === opt.key}
                className={`level-tab ${range === opt.key ? 'active' : ''}`}
                onClick={() => setRange(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="list-controls">
          <StatusBadge tone="info" dot={false}>
            <Satellite size={13} />
            GISTDA เท่านั้น
          </StatusBadge>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!payload || points.length === 0}
            onClick={handleExportCsv}
          >
            <Download size={14} />
            ส่งออก CSV
          </button>
        </div>
      </div>

      {/* State 1: Initial Loading */}
      {loading && !payload ? (
        <LoadingSkeleton
          variant="workspace"
          message="กำลังโหลดประวัติค่า PM2.5 รายชั่วโมงจากฐานข้อมูล GISTDA..."
        />
      ) : error && !payload ? (
        /* State 2: Fatal / Recoverable Error */
        <ErrorState message={error} onRetry={() => void fetchSeries()} />
      ) : !payload || points.length === 0 ? (
        /* State 3: Empty */
        <EmptyState
          title="ไม่พบประวัติข้อมูล GISTDA สำหรับพื้นที่นี้"
          description="ระบบอาจยังไม่ได้เก็บข้อมูลย้อนหลังสำหรับรหัสพื้นที่ที่เลือก หรือฐานข้อมูลยังไม่มี Snapshot ของช่วงเวลานี้"
          actionLabel="กลับไปดูภาพรวมทั้งจังหวัด"
          onAction={() => {
            setLevel('province')
            setRange('48h')
          }}
        />
      ) : (
        <div className="section-stack">
          {error && (
            <div className="alert-banner alert-warning" role="status">
              <span>{error} (กำลังแสดงข้อมูลชุดล่าสุดที่โหลดไว้)</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void fetchSeries()}
              >
                <RefreshCw size={13} />
                ลองใหม่
              </button>
            </div>
          )}

          {/* Zone 1: Compact Metric Strip (Profile A) */}
          <section className="metric-strip" aria-label="สรุปสถิติ GISTDA รายชั่วโมง">
            <div className="metric-strip-item">
              <span className="metric-strip-label">
                ล่าสุด ({latestFmt ? `${latestFmt.dateShort} ${latestFmt.hourLabel}` : '-'})
              </span>
              <span
                className="metric-strip-value"
                style={{
                  color:
                    summary?.latestPm25 !== null && summary?.latestPm25 !== undefined
                      ? getAqiLevel(summary.latestPm25).color
                      : undefined,
                }}
              >
                {summary?.latestPm25 !== null && summary?.latestPm25 !== undefined
                  ? `${summary.latestPm25.toFixed(1)} µg/m³`
                  : '—'}
              </span>
              <span className="metric-strip-meta">{areaHeading}</span>
            </div>

            <div className="metric-strip-item">
              <span className="metric-strip-label">ค่าเฉลี่ยช่วงที่เลือก</span>
              <span className="metric-strip-value">
                {summary?.avgPm25 !== null && summary?.avgPm25 !== undefined
                  ? `${summary.avgPm25.toFixed(1)} µg/m³`
                  : '—'}
              </span>
              <span className="metric-strip-meta tabular-nums">
                สะสม {summary?.count ?? 0} ชั่วโมง
              </span>
            </div>

            <div className="metric-strip-item">
              <span className="metric-strip-label">สูงสุด / ต่ำสุดในรอบ</span>
              <span className="metric-strip-value">
                {summary?.maxPm25 !== null && summary?.maxPm25 !== undefined
                  ? `${summary.maxPm25.toFixed(1)}`
                  : '—'}{' '}
                <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                  / {summary?.minPm25 !== null && summary?.minPm25 !== undefined
                    ? summary.minPm25.toFixed(1)
                    : '—'}
                </span>
              </span>
              <span className="metric-strip-meta tabular-nums">
                สูงสุด {maxFmt ? `${maxFmt.dateShort} ${maxFmt.hourLabel}` : '-'} • ต่ำสุด{' '}
                {minFmt ? `${minFmt.dateShort} ${minFmt.hourLabel}` : '-'}
              </span>
            </div>

            <div className="metric-strip-item">
              <span className="metric-strip-label">ชั่วโมงเกินมาตรฐาน (37.5)</span>
              <span
                className="metric-strip-value"
                style={{
                  color:
                    (summary?.exceedCount ?? 0) > 0
                      ? 'var(--status-danger)'
                      : 'var(--status-success)',
                }}
              >
                {summary?.exceedCount ?? 0} / {summary?.count ?? 0} ชม.
              </span>
              <span className="metric-strip-meta">
                เกณฑ์ไทย ≤ 37.5 µg/m³
              </span>
            </div>
          </section>

          {/* Zone 2: Primary Hourly GISTDA Line Chart */}
          <section className="simple-card section-stack" aria-label="กราฟเส้น PM2.5 รายชั่วโมง GISTDA">
            <div className="card-header-row">
              <div>
                <h2 className="section-title">
                  กราฟเส้นค่า PM2.5 รายชั่วโมง (GISTDA) — {areaHeading}
                </h2>
                <p className="subtle-meta" style={{ margin: '2px 0 0' }}>
                  แสดงเฉพาะข้อมูล Snapshot จากดาวเทียมและแบบจำลอง GISTDA ที่บันทึกใน SQLite
                </p>
              </div>
              {loading && (
                <span className="subtle-meta tabular-nums">กำลังอัปเดต...</span>
              )}
            </div>

            <GistdaHourlyLineChart
              points={points}
              selectedIndex={selectedIndex}
              onSelectIndex={setSelectedIndex}
              showAvg24h={showAvg24h}
              onToggleAvg24h={() => setShowAvg24h((v) => !v)}
            />
          </section>

          {/* Zone 3: Synchronized Hourly Data Table (<= 5 columns, tabular-nums) */}
          <section className="simple-card section-stack" aria-label="ตารางประวัติรายชั่วโมง GISTDA">
            <div className="card-header-row">
              <h3 className="section-title tabular-nums">
                บันทึกค่า GISTDA รายชั่วโมง ({tableRows.length} ชั่วโมง)
              </h3>
              {tableRows.length > 24 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowAllRows((v) => !v)}
                >
                  {showAllRows
                    ? 'แสดงเฉพาะ 24 ชม.ล่าสุด'
                    : `แสดงทั้งหมด ${tableRows.length} ชั่วโมง`}
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>วัน – เวลา (ชั่วโมง)</th>
                    <th className="num">PM2.5 (µg/m³)</th>
                    <th className="num">เฉลี่ย 24 ชม.</th>
                    <th className="num">เปลี่ยนแปลง</th>
                    <th>ระดับคุณภาพอากาศ</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row) => {
                    const fmt = formatGistdaTimestamp(row.recordedAt)
                    const aqi = getAqiLevel(row.pm25)
                    const isFocused = selectedIndex === row.chartIndex
                    return (
                      <tr
                        key={row.recordedAt}
                        className={isFocused ? 'gistda-row-focused' : undefined}
                        style={{ cursor: 'pointer' }}
                        onClick={() => setSelectedIndex(row.chartIndex)}
                      >
                        <td className="tabular-nums">
                          <strong>{fmt.hourLabel} น.</strong>{' '}
                          <span className="subtle-meta">{fmt.dateFull}</span>
                        </td>
                        <td className="num" style={{ fontWeight: 700, color: aqi.color }}>
                          {row.pm25.toFixed(1)}
                        </td>
                        <td className="num subtle-meta">
                          {row.pm25Avg24h > 0 ? row.pm25Avg24h.toFixed(1) : '—'}
                        </td>
                        <td
                          className="num"
                          style={{
                            color:
                              row.delta === null
                                ? 'var(--text-muted)'
                                : row.delta > 0.05
                                  ? 'var(--status-danger)'
                                  : row.delta < -0.05
                                    ? 'var(--status-success)'
                                    : 'var(--text-secondary)',
                          }}
                        >
                          {row.delta === null
                            ? '—'
                            : row.delta > 0
                              ? `+${row.delta.toFixed(1)}`
                              : row.delta.toFixed(1)}
                        </td>
                        <td>
                          <span
                            className="aqi-pill"
                            style={{
                              backgroundColor: aqi.badgeBg,
                              color: aqi.badgeText,
                              borderColor: aqi.borderColor,
                            }}
                          >
                            {aqi.labelTh}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
