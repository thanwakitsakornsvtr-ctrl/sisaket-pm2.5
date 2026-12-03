import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Bell,
  Check,
  Download,
  Flame,
  Plus,
  Printer,
  Trash2,
  TrendingUp,
  Wind,
} from 'lucide-react'
import { agencyApi } from '../services/apiClient'
import type {
  AgencyDashboardPayload,
  AlertLog,
  HistoryPoint,
  WatchlistRule,
} from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

interface AgencyToolsPageProps {
  agencyData: AgencyDashboardPayload | null
  onRefreshAgency: () => Promise<void>
}

export function AgencyToolsPage({
  agencyData,
  onRefreshAgency,
}: AgencyToolsPageProps) {
  const [rules, setRules] = useState<WatchlistRule[]>([])
  const [alerts, setAlerts] = useState<AlertLog[]>([])
  const [loadingWatchlist, setLoadingWatchlist] = useState(false)

  // History chart state
  const [historyAreaCode, setHistoryAreaCode] = useState<string>('33')
  const [historyRange, setHistoryRange] = useState<'24h' | '7d' | '30d'>('7d')
  const [historyPoints, setHistoryPoints] = useState<HistoryPoint[]>([])
  const [monthlyRows, setMonthlyRows] = useState<
    Array<{ month: string; avg_pm25: number; max_pm25: number; samples: number }>
  >([])

  // New Watchlist form
  const [newLevel, setNewLevel] = useState<'amphoe' | 'tambon'>('tambon')
  const [newCode, setNewCode] = useState<string>('330101')
  const [newThreshold, setNewThreshold] = useState<number>(37.5)
  const [newHours, setNewHours] = useState<number>(1)
  const [exporting, setExporting] = useState<boolean>(false)

  const loadWatchlist = useCallback(async () => {
    setLoadingWatchlist(true)
    try {
      const res = await agencyApi.watchlist()
      setRules(res.rules)
      setAlerts(res.alerts)
    } finally {
      setLoadingWatchlist(false)
    }
  }, [])

  const loadHistory = useCallback(async () => {
    try {
      const res = await agencyApi.history(historyAreaCode, historyRange)
      if (historyRange === '24h') {
        setHistoryPoints(res.points ?? [])
        setMonthlyRows([])
      } else {
        setHistoryPoints(res.daily ?? [])
        setMonthlyRows(res.monthly ?? [])
      }
    } catch {
      setHistoryPoints([])
    }
  }, [historyAreaCode, historyRange])

  useEffect(() => {
    void loadWatchlist()
  }, [loadWatchlist])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const areaOptions = useMemo(() => {
    if (!agencyData) return []
    if (newLevel === 'amphoe') {
      return agencyData.amphoes.map((a) => ({
        code: String(a.ap_idn),
        name: `อ.${a.ap_tn}`,
      }))
    }
    return agencyData.tambons.map((t) => ({
      code: String(t.tb_idn),
      name: `ต.${t.tb_tn} (อ.${t.ap_tn})`,
    }))
  }, [agencyData, newLevel])

  useEffect(() => {
    if (areaOptions.length > 0 && !areaOptions.some((o) => o.code === newCode)) {
      setNewCode(areaOptions[0].code)
    }
  }, [areaOptions, newCode])

  const handleAddRule = async (e: FormEvent) => {
    e.preventDefault()
    const opt = areaOptions.find((o) => o.code === newCode)
    if (!opt) return
    await agencyApi.createWatchlist({
      areaLevel: newLevel,
      areaCode: opt.code,
      areaNameTh: opt.name,
      thresholdPm25: newThreshold,
      consecutiveHours: newHours,
    })
    await Promise.all([loadWatchlist(), onRefreshAgency()])
  }

  const handleDeleteRule = async (id: number) => {
    await agencyApi.deleteWatchlist(id)
    await loadWatchlist()
  }

  const handleAck = async (id: number) => {
    await agencyApi.ackAlert(id)
    await Promise.all([loadWatchlist(), onRefreshAgency()])
  }

  const handleDownloadCsv = async (level: 'amphoe' | 'tambon') => {
    setExporting(true)
    try {
      await agencyApi.downloadCsv(level)
    } finally {
      setExporting(false)
    }
  }

  const topAmphoes = useMemo(() => {
    if (!agencyData) return []
    return [...agencyData.amphoes].sort((a, b) => b.pm25 - a.pm25).slice(0, 10)
  }, [agencyData])

  const unackedAlerts = alerts.filter((a) => !a.acknowledged_at)

  return (
    <main className="page-container">
      {/* War Room Print Header (visible on screen & nicely formatted when printing PDF) */}
      <section className="simple-card" style={{ marginBottom: '1rem' }}>
        <div className="card-header-row">
          <div>
            <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.28rem' }}>
              ศูนย์ปฏิบัติการเฝ้าระวัง PM2.5 จังหวัดศรีสะเกษ (Agency War Room)
            </h2>
            <p className="subtle-meta" style={{ margin: 0 }}>
              ข้อมูลสะสมในฐานข้อมูล: {agencyData?.storedHoursCount ?? 0} รอบชั่วโมง • อัปเดตล่าสุด:{' '}
              {agencyData?.recordedAt || '-'}
            </p>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              disabled={exporting}
              onClick={() => void handleDownloadCsv('amphoe')}
            >
              <Download size={14} />
              Export CSV (อำเภอ)
            </button>
            <button
              type="button"
              className="btn"
              disabled={exporting}
              onClick={() => void handleDownloadCsv('tambon')}
            >
              <Download size={14} />
              Export CSV (ตำบล)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              พิมพ์ / บันทึก PDF War Room
            </button>
          </div>
        </div>
      </section>

      {/* Active Alerts Banner */}
      {unackedAlerts.length > 0 && (
        <section className="alert-banner-card" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <AlertTriangle size={18} color="#dc2626" />
            <strong style={{ color: '#991b1b' }}>
              แจ้งเตือนพื้นที่เฝ้าระวังเกินเกณฑ์ ({unackedAlerts.length} รายการ)
            </strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            {unackedAlerts.map((al) => (
              <div key={al.id} className="alert-item-row">
                <span>
                  <strong>{al.area_name_th}</strong> — ค่าล่าสุด{' '}
                  <strong style={{ color: '#dc2626' }}>{al.pm25.toFixed(1)} µg/m³</strong>{' '}
                  (เกณฑ์ ≥ {al.threshold_pm25}) • เวลา {al.triggered_at}
                </span>
                <button
                  type="button"
                  className="btn no-print"
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.76rem' }}
                  onClick={() => void handleAck(al.id)}
                >
                  <Check size={13} />
                  รับทราบ
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Row 1: Weekly/Monthly History Chart + Watchlist Manager */}
      <section className="overview-top-grid">
        <div className="simple-card">
          <div className="card-header-row" style={{ marginBottom: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <TrendingUp size={17} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                กราฟเปรียบเทียบรายชั่วโมง / รายสัปดาห์ / รายเดือน (จากฐานข้อมูล)
              </h3>
            </div>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <select
              className="filter-select"
              style={{ width: 'auto', height: '34px', fontSize: '0.82rem' }}
              value={historyAreaCode}
              onChange={(e) => setHistoryAreaCode(e.target.value)}
              aria-label="เลือกพื้นที่ดูประวัติ"
            >
              <option value="33">ทั้งจังหวัดศรีสะเกษ (33)</option>
              {agencyData?.amphoes.map((a) => (
                <option key={a.ap_idn} value={String(a.ap_idn)}>
                  อ.{a.ap_tn}
                </option>
              ))}
            </select>

            <div className="level-tabs">
              {(['24h', '7d', '30d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`level-tab ${historyRange === r ? 'active' : ''}`}
                  onClick={() => setHistoryRange(r)}
                >
                  {r === '24h' ? 'รายชั่วโมง' : r === '7d' ? 'รายสัปดาห์ (7 วัน)' : 'รายเดือน (30 วัน)'}
                </button>
              ))}
            </div>
          </div>

          <HistorySvgChart points={historyPoints} />

          {monthlyRows.length > 0 && (
            <div style={{ marginTop: '0.75rem' }}>
              <div className="subtle-meta" style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
                สรุปรายเดือน (สะสมใน SQLite)
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>เดือน</th>
                    <th>เฉลี่ย (µg/m³)</th>
                    <th>สูงสุด (µg/m³)</th>
                    <th>จำนวนรอบเก็บ</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyRows.map((m) => (
                    <tr key={m.month}>
                      <td>{m.month}</td>
                      <td>{m.avg_pm25.toFixed(1)}</td>
                      <td>{m.max_pm25.toFixed(1)}</td>
                      <td>{m.samples}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Watchlist Manager */}
        <div className="simple-card">
          <div className="card-header-row" style={{ marginBottom: '0.65rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Bell size={17} color="#ea580c" />
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                ระบบ Watchlist & แจ้งเตือนรายอำเภอ / ตำบล ({rules.length})
              </h3>
            </div>
          </div>

          <form onSubmit={(e) => void handleAddRule(e)} className="watchlist-form no-print">
            <select
              className="filter-select"
              style={{ height: '34px', fontSize: '0.8rem' }}
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value as 'amphoe' | 'tambon')}
            >
              <option value="tambon">ระดับตำบล</option>
              <option value="amphoe">ระดับอำเภอ</option>
            </select>
            <select
              className="filter-select"
              style={{ height: '34px', fontSize: '0.8rem' }}
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
            >
              {areaOptions.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.5"
              min="5"
              max="300"
              className="filter-input"
              style={{ height: '34px', fontSize: '0.8rem' }}
              value={newThreshold}
              onChange={(e) => setNewThreshold(Number(e.target.value))}
              title="เกณฑ์แจ้งเตือน (µg/m³)"
            />
            <input
              type="number"
              min="1"
              max="24"
              className="filter-input"
              style={{ height: '34px', fontSize: '0.8rem' }}
              value={newHours}
              onChange={(e) => setNewHours(Number(e.target.value))}
              title="จำนวนชั่วโมงต่อเนื่อง"
            />
            <button type="submit" className="btn btn-primary" style={{ height: '34px', fontSize: '0.8rem' }}>
              <Plus size={14} />
              เพิ่ม Watchlist
            </button>
          </form>

          {loadingWatchlist ? (
            <div className="subtle-meta">กำลังโหลด Watchlist...</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>พื้นที่เฝ้าระวัง</th>
                  <th>เกณฑ์ (µg/m³)</th>
                  <th>ต่อเนื่อง</th>
                  <th className="no-print">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td>{r.area_name_th}</td>
                    <td>≥ {r.threshold_pm25}</td>
                    <td>{r.consecutive_hours} ชม.</td>
                    <td className="no-print">
                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '0.2rem 0.45rem', fontSize: '0.74rem' }}
                        onClick={() => void handleDeleteRule(r.id)}
                        title="ลบกฎเฝ้าระวัง"
                      >
                        <Trash2 size={13} color="#dc2626" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Row 2: War Room Summary Table (Top 10 Amphoes + Wind + Hotspots) */}
      <section className="overview-top-grid">
        <div className="simple-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.6rem' }}>
            <Wind size={17} color="#0284c7" />
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              10 อันดับอำเภอค่าฝุ่นสูงสุด & สภาพลม (War Room Summary)
            </h3>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>อำเภอ</th>
                <th>PM2.5 (µg/m³)</th>
                <th>เฉลี่ย 24 ชม.</th>
                <th>เกณฑ์</th>
                <th>ลม (km/h)</th>
              </tr>
            </thead>
            <tbody>
              {topAmphoes.map((a) => {
                const aqi = getAqiLevel(a.pm25)
                const wind = agencyData?.windVectors.find(
                  (w) => Number(w.amphoe_code) === a.ap_idn
                )
                return (
                  <tr key={a.ap_idn}>
                    <td>อ.{a.ap_tn}</td>
                    <td style={{ fontWeight: 700, color: aqi.color }}>
                      {a.pm25.toFixed(1)}
                    </td>
                    <td>{a.pm25Avg24hr.toFixed(1)}</td>
                    <td>{aqi.labelTh}</td>
                    <td>
                      {wind
                        ? `${wind.wind_speed_10m.toFixed(1)} (${wind.wind_direction_10m}°)`
                        : '-'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="simple-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Flame size={17} color="#dc2626" />
              <h3 style={{ margin: 0, fontSize: '1rem' }}>
                จุดความร้อน (NASA FIRMS Hotspots)
              </h3>
            </div>
            <span
              className={`status-pill ${agencyData?.hotspotConfig.configured ? 'live' : 'fallback'}`}
            >
              {agencyData?.hotspotConfig.configured
                ? `เชื่อมต่อแล้ว (${agencyData.hotspotConfig.source})`
                : 'รอตั้งค่า NASA_FIRMS_MAP_KEY'}
            </span>
          </div>

          {!agencyData?.hotspotConfig.configured ? (
            <div className="trust-note-box">
              <span>
                เตรียมโครงสร้างฐานข้อมูลและตัวดึงข้อมูล NASA FIRMS ไว้พร้อมแล้ว (กรอบพิกัด{' '}
                <code>{agencyData?.hotspotConfig.bbox}</code>) เพียงนำ Key ฟรีมาใส่ใน{' '}
                <code>NASA_FIRMS_MAP_KEY</code> ในไฟล์ <code>.env</code> แล้วสั่ง Collect ข้อมูลจุดความร้อนจริงจะปรากฏทันทีครับ
              </span>
            </div>
          ) : agencyData.hotspots.length === 0 ? (
            <div className="subtle-meta">
              ไม่พบจุดความร้อนในกรอบพื้นที่ศรีสะเกษช่วง 48 ชม. ล่าสุด
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>วัน-เวลา</th>
                  <th>อำเภอ / ตำบล</th>
                  <th>FRP (MW)</th>
                  <th>ความเชื่อมั่น</th>
                </tr>
              </thead>
              <tbody>
                {agencyData.hotspots.slice(0, 15).map((h) => (
                  <tr key={h.id}>
                    <td>
                      {h.acq_date} {h.acq_time}
                    </td>
                    <td>
                      {h.tambon_name_th ? `ต.${h.tambon_name_th} ` : ''}
                      {h.amphoe_name_th}
                    </td>
                    <td>{h.frp ?? '-'}</td>
                    <td>{h.confidence || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </main>
  )
}

function HistorySvgChart({ points }: { points: HistoryPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="subtle-meta" style={{ padding: '1.2rem 0' }}>
        ยังไม่มีประวัติในฐานข้อมูลสำหรับช่วงนี้ (ระบบจะสะสมข้อมูลรายชั่วโมงต่อเนื่อง)
      </div>
    )
  }

  if (points.length === 1) {
    const p = points[0]
    return (
      <div className="trust-note-box">
        <span>
          มีข้อมูลเริ่มต้น <strong>1 จุด</strong> ({p.bucket}): ค่าเฉลี่ย{' '}
          <strong>{p.avg_pm25.toFixed(1)} µg/m³</strong> — กราฟเส้นจะวาดอัตโนมัติเมื่อสะสมข้อมูลครบ 2 รอบขึ้นไป
        </span>
      </div>
    )
  }

  const width = 460
  const height = 140
  const pad = 18
  const vals = points.flatMap((p) => [p.avg_pm25, p.max_pm25])
  const minV = Math.max(0, Math.min(...vals) - 2)
  const maxV = Math.max(...vals, 20) + 2
  const span = maxV - minV || 1

  const toX = (i: number) =>
    pad + (i / (points.length - 1)) * (width - pad * 2)
  const toY = (v: number) =>
    height - pad - ((v - minV) / span) * (height - pad * 2)

  const avgPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.avg_pm25).toFixed(1)}`)
    .join(' ')

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: '140px' }}>
        <path
          d={avgPath}
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={p.bucket}
            cx={toX(i)}
            cy={toY(p.avg_pm25)}
            r="3.2"
            fill="#0284c7"
          />
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
        <span>{points[0].bucket}</span>
        <span>จำนวน {points.length} จุดข้อมูล</span>
        <span>{points[points.length - 1].bucket}</span>
      </div>
    </div>
  )
}
