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
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PartialBanner,
} from '../components/ui/PageState'
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer'
import { StatusBadge } from '../components/ui/StatusBadge'
import { agencyRepository } from '../services/agency/agencyRepository'
import { isAbortError } from '../services/client'
import type {
  AgencyDashboardPayload,
  AlertLog,
  HistoryPoint,
  WatchlistRule,
} from '../types/pm25'
import { getAqiLevel } from '../utils/aqi'

export type AgencySubTab = 'alerts' | 'history' | 'hotspots'

interface AgencyToolsPageProps {
  agencyData: AgencyDashboardPayload | null
  onRefreshAgency: () => Promise<void>
  initialTab?: AgencySubTab
  onTabChange?: (tab: AgencySubTab) => void
}

export function AgencyToolsPage({
  agencyData,
  onRefreshAgency,
  initialTab = 'alerts',
  onTabChange,
}: AgencyToolsPageProps) {
  const [activeTab, setActiveTab] = useState<AgencySubTab>(initialTab)
  const [rules, setRules] = useState<WatchlistRule[]>([])
  const [alerts, setAlerts] = useState<AlertLog[]>([])
  const [loadingWatchlist, setLoadingWatchlist] = useState(true)
  const [watchlistError, setWatchlistError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [pendingRuleDelete, setPendingRuleDelete] = useState<WatchlistRule | null>(null)
  const [pendingAckAlert, setPendingAckAlert] = useState<AlertLog | null>(null)
  const [pendingActionId, setPendingActionId] = useState<string | null>(null)

  // History chart state
  const [historyAreaCode, setHistoryAreaCode] = useState<string>('33')
  const [historyRange, setHistoryRange] = useState<'24h' | '7d' | '30d'>('7d')
  const [historyPoints, setHistoryPoints] = useState<HistoryPoint[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [monthlyRows, setMonthlyRows] = useState<
    Array<{ month: string; avg_pm25: number; max_pm25: number; samples: number }>
  >([])

  // Watchlist Drawer form
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [newLevel, setNewLevel] = useState<'amphoe' | 'tambon'>('tambon')
  const [newCode, setNewCode] = useState<string>('330101')
  const [newThreshold, setNewThreshold] = useState<number>(37.5)
  const [newHours, setNewHours] = useState<number>(1)
  const [submittingRule, setSubmittingRule] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<boolean>(false)

  const handleSelectTab = (tab: AgencySubTab) => {
    setActiveTab(tab)
    onTabChange?.(tab)
  }

  const loadWatchlist = useCallback(async (signal?: AbortSignal) => {
    setLoadingWatchlist(true)
    setWatchlistError(null)
    try {
      const res = await agencyRepository.watchlist(signal)
      setRules(res.rules)
      setAlerts(res.alerts)
    } catch (err) {
      if (isAbortError(err)) return
      setWatchlistError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการเฝ้าระวังได้'
      )
    } finally {
      setLoadingWatchlist(false)
    }
  }, [])

  const loadHistory = useCallback(
    async (signal?: AbortSignal) => {
      setHistoryLoading(true)
      setHistoryError(null)
      try {
        const res = await agencyRepository.history(
          historyAreaCode,
          historyRange,
          signal
        )
        if (historyRange === '24h') {
          setHistoryPoints(res.points ?? [])
          setMonthlyRows([])
        } else {
          setHistoryPoints(res.daily ?? [])
          setMonthlyRows(res.monthly ?? [])
        }
      } catch (err) {
        if (isAbortError(err)) return
        setHistoryPoints([])
        setHistoryError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลย้อนหลังได้'
        )
      } finally {
        setHistoryLoading(false)
      }
    },
    [historyAreaCode, historyRange]
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadWatchlist(controller.signal)
    return () => controller.abort()
  }, [loadWatchlist])

  useEffect(() => {
    const controller = new AbortController()
    void loadHistory(controller.signal)
    return () => controller.abort()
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
    if (!opt) {
      setFormError('กรุณาเลือกพื้นที่เฝ้าระวัง')
      return
    }
    if (!Number.isFinite(newThreshold) || newThreshold < 5 || newThreshold > 300) {
      setFormError('เกณฑ์ค่าฝุ่นต้องอยู่ระหว่าง 5 – 300 µg/m³')
      return
    }
    setSubmittingRule(true)
    setFormError(null)
    setActionError(null)
    try {
      await agencyRepository.createWatchlist({
        areaLevel: newLevel,
        areaCode: opt.code,
        areaNameTh: opt.name,
        thresholdPm25: newThreshold,
        consecutiveHours: newHours,
      })
      setDrawerOpen(false)
      setActionNotice(`เพิ่มกฎเฝ้าระวังพื้นที่ “${opt.name}” เรียบร้อยแล้ว`)
      await Promise.all([loadWatchlist(), onRefreshAgency()])
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'เพิ่มกฎเฝ้าระวังไม่สำเร็จ')
    } finally {
      setSubmittingRule(false)
    }
  }

  const handleConfirmDeleteRule = async () => {
    if (!pendingRuleDelete) return
    setPendingActionId(`del-${pendingRuleDelete.id}`)
    setActionError(null)
    try {
      await agencyRepository.deleteWatchlist(pendingRuleDelete.id)
      setActionNotice(`ลบกฎเฝ้าระวัง “${pendingRuleDelete.area_name_th}” แล้ว`)
      setPendingRuleDelete(null)
      await loadWatchlist()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ลบกฎเฝ้าระวังไม่สำเร็จ')
    } finally {
      setPendingActionId(null)
    }
  }

  const handleConfirmAck = async () => {
    if (!pendingAckAlert) return
    const id = pendingAckAlert.id
    setPendingActionId(`ack-${id}`)
    setActionError(null)
    try {
      await agencyRepository.ackAlert(id)
      setActionNotice(`รับทราบการแจ้งเตือนพื้นที่ “${pendingAckAlert.area_name_th}” เรียบร้อยแล้ว`)
      setPendingAckAlert(null)
      await Promise.all([loadWatchlist(), onRefreshAgency()])
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'บันทึกรับทราบไม่สำเร็จ')
    } finally {
      setPendingActionId(null)
    }
  }

  const handleDownloadCsv = async (level: 'amphoe' | 'tambon') => {
    setExporting(true)
    setActionError(null)
    try {
      await agencyRepository.downloadCsv(level)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'ไม่สามารถส่งออกไฟล์ CSV ได้')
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
    <main className="page-container section-stack">
      {!agencyData && (
        <PartialBanner
          message="ไม่สามารถเชื่อมต่อฐานข้อมูลศูนย์เฝ้าระวังได้บางส่วน กำลังแสดงข้อมูลเท่าที่พร้อมใช้งาน"
          onRetry={() => void onRefreshAgency()}
        />
      )}

      {/* Compact War Room Header */}
      <section className="simple-card">
        <div className="card-header-row">
          <div>
            <h2 className="page-title" style={{ fontSize: '1.3rem' }}>
              ศูนย์เฝ้าระวังหน่วยงาน จังหวัดศรีสะเกษ
            </h2>
            <p className="subtle-meta tabular-nums" style={{ margin: '4px 0 0' }}>
              ข้อมูลสะสมในฐานข้อมูล {agencyData?.storedHoursCount ?? 0} รอบชั่วโมง • อัปเดตล่าสุด:{' '}
              {agencyData?.recordedAt || 'ยังไม่มีข้อมูล'}
            </p>
          </div>

          <div className="no-print" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={exporting}
              onClick={() => void handleDownloadCsv('amphoe')}
            >
              <Download size={14} />
              CSV อำเภอ
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={exporting}
              onClick={() => void handleDownloadCsv('tambon')}
            >
              <Download size={14} />
              CSV ตำบล
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              พิมพ์ / บันทึก PDF
            </button>
          </div>
        </div>

        {/* Sub-tab navigation (1 Page = 1 Primary Job per tab) */}
        <div className="no-print" style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div className="level-tabs" role="tablist" aria-label="มุมมองศูนย์เฝ้าระวัง">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'alerts'}
              className={`level-tab ${activeTab === 'alerts' ? 'active' : ''}`}
              onClick={() => handleSelectTab('alerts')}
            >
              <Bell size={14} />
              แจ้งเตือน & เฝ้าระวัง
              {unackedAlerts.length > 0 && (
                <span className="nav-alert-badge">{unackedAlerts.length}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              className={`level-tab ${activeTab === 'history' ? 'active' : ''}`}
              onClick={() => handleSelectTab('history')}
            >
              <TrendingUp size={14} />
              แนวโน้มย้อนหลัง & 10 อันดับ
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hotspots'}
              className={`level-tab ${activeTab === 'hotspots' ? 'active' : ''}`}
              onClick={() => handleSelectTab('hotspots')}
            >
              <Flame size={14} />
              จุดความร้อน ({agencyData?.hotspots.length ?? 0})
            </button>
          </div>

          {activeTab === 'alerts' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setFormError(null)
                setDrawerOpen(true)
              }}
              disabled={!agencyData}
            >
              <Plus size={14} />
              เพิ่มพื้นที่เฝ้าระวัง
            </button>
          )}
        </div>
      </section>

      {actionNotice && (
        <div className="public-status-note" style={{ marginTop: 0 }} role="status">
          <span>{actionNotice}</span>
        </div>
      )}

      {actionError && (
        <div className="form-error-box" role="alert">
          {actionError}
        </div>
      )}

      {/* Tab 1: Alerts & Watchlist */}
      {activeTab === 'alerts' && (
        <section className="section-stack">
          {unackedAlerts.length > 0 && (
            <div className="alert-banner-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <AlertTriangle size={18} style={{ color: 'var(--status-danger)' }} />
                <strong style={{ color: 'var(--status-danger)' }}>
                  พื้นที่ค่าฝุ่นเกินเกณฑ์ที่รอรับทราบ ({unackedAlerts.length} รายการ)
                </strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {unackedAlerts.map((al) => (
                  <div key={al.id} className="alert-item-row tabular-nums">
                    <span>
                      <strong>{al.area_name_th}</strong> — ค่าล่าสุด{' '}
                      <strong style={{ color: 'var(--status-danger)' }}>
                        {al.pm25.toFixed(1)} µg/m³
                      </strong>{' '}
                      (เกณฑ์ ≥ {al.threshold_pm25}) • เวลา {al.triggered_at}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm no-print"
                      disabled={pendingActionId === `ack-${al.id}`}
                      onClick={() => setPendingAckAlert(al)}
                    >
                      <Check size={13} />
                      {pendingActionId === `ack-${al.id}` ? 'กำลังบันทึก...' : 'รับทราบ'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="simple-card">
            <div className="card-header-row" style={{ marginBottom: '12px' }}>
              <h3 className="section-title tabular-nums">
                กฎเฝ้าระวังรายอำเภอ / ตำบล ({rules.length})
              </h3>
            </div>

            {loadingWatchlist ? (
              <LoadingSkeleton variant="table" message="กำลังโหลดรายการเฝ้าระวัง..." />
            ) : watchlistError ? (
              <ErrorState
                message={watchlistError}
                onRetry={() => void loadWatchlist()}
              />
            ) : rules.length === 0 ? (
              <EmptyState
                title="ยังไม่มีพื้นที่เฝ้าระวัง"
                description="กำหนดพื้นที่และเกณฑ์ PM2.5 เพื่อให้ระบบแจ้งเตือนอัตโนมัติเมื่อค่าฝุ่นเกินกำหนด"
                actionLabel="เพิ่มพื้นที่เฝ้าระวังแรก"
                onAction={() => setDrawerOpen(true)}
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>พื้นที่เฝ้าระวัง</th>
                      <th className="num">เกณฑ์ (µg/m³)</th>
                      <th className="num">ต่อเนื่อง (ชม.)</th>
                      <th>ผู้ตั้งกฎ</th>
                      <th className="num no-print">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.area_name_th}</strong>
                        </td>
                        <td className="num">≥ {r.threshold_pm25.toFixed(1)}</td>
                        <td className="num">{r.consecutive_hours}</td>
                        <td className="subtle-meta">{r.created_by}</td>
                        <td className="num no-print">
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={pendingActionId === `del-${r.id}`}
                            onClick={() => setPendingRuleDelete(r)}
                            aria-label={`ลบกฎเฝ้าระวัง ${r.area_name_th}`}
                          >
                            <Trash2 size={14} style={{ color: 'var(--status-danger)' }} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 2: History & Top 10 War Room Summary */}
      {activeTab === 'history' && (
        <section className="overview-top-grid">
          <div className="simple-card section-stack">
            <div className="card-header-row">
              <h3 className="section-title">กราฟแนวโน้มจากฐานข้อมูล</h3>
            </div>

            <div className="no-print" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <select
                className="filter-select"
                style={{ width: 'auto', minHeight: '36px', fontSize: '0.86rem' }}
                value={historyAreaCode}
                onChange={(e) => setHistoryAreaCode(e.target.value)}
                aria-label="เลือกพื้นที่ดูประวัติ"
              >
                <option value="33">ทั้งจังหวัดศรีสะเกษ</option>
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
                    {r === '24h' ? '24 ชม.' : r === '7d' ? '7 วัน' : '30 วัน'}
                  </button>
                ))}
              </div>
            </div>

            {historyLoading ? (
              <LoadingSkeleton variant="table" />
            ) : historyError ? (
              <ErrorState
                message={historyError}
                onRetry={() => void loadHistory()}
              />
            ) : (
              <HistorySvgChart points={historyPoints} />
            )}

            {monthlyRows.length > 0 && (
              <div>
                <div className="subtle-meta" style={{ fontWeight: 700, marginBottom: '6px' }}>
                  สรุปรายเดือน
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>เดือน</th>
                        <th className="num">เฉลี่ย (µg/m³)</th>
                        <th className="num">สูงสุด (µg/m³)</th>
                        <th className="num">จำนวนรอบ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyRows.map((m) => (
                        <tr key={m.month}>
                          <td className="tabular-nums">{m.month}</td>
                          <td className="num">{m.avg_pm25.toFixed(1)}</td>
                          <td className="num">{m.max_pm25.toFixed(1)}</td>
                          <td className="num">{m.samples}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="simple-card section-stack">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wind size={17} style={{ color: 'var(--accent-primary)' }} />
              <h3 className="section-title">10 อันดับอำเภอค่าฝุ่นสูงสุด & ลม</h3>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>อำเภอ</th>
                    <th className="num">PM2.5</th>
                    <th className="num">เฉลี่ย 24 ชม.</th>
                    <th>เกณฑ์</th>
                    <th className="num">ลม (km/h)</th>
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
                        <td className="num" style={{ fontWeight: 700, color: aqi.color }}>
                          {a.pm25.toFixed(1)}
                        </td>
                        <td className="num">{a.pm25Avg24hr.toFixed(1)}</td>
                        <td>{aqi.labelTh}</td>
                        <td className="num">
                          {wind
                            ? `${wind.wind_speed_10m.toFixed(1)} (${wind.wind_direction_10m}°)`
                            : 'ไม่มีข้อมูล'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Tab 3: Hotspots */}
      {activeTab === 'hotspots' && (
        <section className="simple-card section-stack">
          <div className="card-header-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Flame size={18} style={{ color: 'var(--status-danger)' }} />
              <h3 className="section-title">จุดความร้อน (NASA FIRMS Hotspots)</h3>
            </div>
            <StatusBadge tone={agencyData?.hotspotConfig.configured ? 'success' : 'warning'}>
              {agencyData?.hotspotConfig.configured
                ? `เชื่อมต่อแล้ว (${agencyData.hotspotConfig.source})`
                : 'ยังไม่ได้ตั้งค่าคีย์ NASA FIRMS'}
            </StatusBadge>
          </div>

          {!agencyData?.hotspotConfig.configured ? (
            <EmptyState
              title="ยังไม่ได้เชื่อมต่อแหล่งข้อมูลจุดความร้อน"
              description={`ผู้ดูแลระบบสามารถเพิ่มคีย์ NASA FIRMS ในการตั้งค่าเซิร์ฟเวอร์ (พื้นที่กรอบ ${agencyData?.hotspotConfig.bbox ?? 'ศรีสะเกษ'}) เพื่อให้จุดความร้อนแสดงอัตโนมัติ`}
            />
          ) : agencyData.hotspots.length === 0 ? (
            <EmptyState
              title="ไม่พบจุดความร้อนในช่วง 48 ชั่วโมงล่าสุด"
              description="ไม่พบสัญญาณจุดความร้อนจากดาวเทียมในขอบเขตพื้นที่จังหวัดศรีสะเกษ"
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>วัน-เวลา</th>
                    <th>อำเภอ / ตำบล</th>
                    <th className="num">กำลังความร้อน (MW)</th>
                    <th>ความเชื่อมั่น</th>
                  </tr>
                </thead>
                <tbody>
                  {agencyData.hotspots.slice(0, 20).map((h) => (
                    <tr key={h.id}>
                      <td className="tabular-nums">
                        {h.acq_date} {h.acq_time}
                      </td>
                      <td>
                        {h.tambon_name_th ? `ต.${h.tambon_name_th} ` : ''}
                        {h.amphoe_name_th}
                      </td>
                      <td className="num">{h.frp ?? 'ไม่ระบุ'}</td>
                      <td>{h.confidence || 'ไม่ระบุ'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Slide-Over Drawer: Add Watchlist Rule */}
      <SlideOverDrawer
        open={drawerOpen}
        title="เพิ่มพื้นที่เฝ้าระวังใหม่"
        subtitle="กำหนดเกณฑ์ PM2.5 สำหรับแจ้งเตือนเจ้าหน้าที่เมื่อค่าฝุ่นสูงต่อเนื่อง"
        onClose={() => !submittingRule && setDrawerOpen(false)}
      >
        <form
          id="watchlist-drawer-form"
          onSubmit={(e) => void handleAddRule(e)}
          className="login-form form-narrow"
        >
          <label className="form-field">
            <span>ระดับพื้นที่</span>
            <select
              className="filter-select"
              value={newLevel}
              onChange={(e) => setNewLevel(e.target.value as 'amphoe' | 'tambon')}
            >
              <option value="tambon">ระดับตำบล</option>
              <option value="amphoe">ระดับอำเภอ</option>
            </select>
          </label>

          <label className="form-field">
            <span>เลือกพื้นที่</span>
            <select
              className="filter-select"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
            >
              {areaOptions.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>เกณฑ์แจ้งเตือน PM2.5 (µg/m³)</span>
            <input
              type="number"
              step="0.5"
              min="5"
              max="300"
              className="filter-input tabular-nums"
              value={newThreshold}
              onChange={(e) => setNewThreshold(Number(e.target.value))}
              required
            />
          </label>

          <label className="form-field">
            <span>จำนวนชั่วโมงต่อเนื่อง</span>
            <input
              type="number"
              min="1"
              max="24"
              className="filter-input tabular-nums"
              value={newHours}
              onChange={(e) => setNewHours(Number(e.target.value))}
              required
            />
          </label>

          {formError && (
            <div className="form-error-box" role="alert">
              {formError}
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setDrawerOpen(false)}
              disabled={submittingRule}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingRule}
            >
              <Plus size={14} />
              {submittingRule ? 'กำลังบันทึก...' : 'บันทึกกฎเฝ้าระวัง'}
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Accessible Ack Alert Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingAckAlert)}
        title="ยืนยันการรับทราบแจ้งเตือน"
        description={`ยืนยันบันทึกรับทราบค่าฝุ่น ${pendingAckAlert?.pm25.toFixed(1) ?? ''} µg/m³ ในพื้นที่ “${pendingAckAlert?.area_name_th ?? ''}” (เวลา ${pendingAckAlert?.triggered_at ?? ''}) ลงบันทึกประวัติหรือไม่?`}
        confirmLabel="ยืนยันรับทราบ"
        busy={Boolean(pendingAckAlert && pendingActionId === `ack-${pendingAckAlert.id}`)}
        onConfirm={() => void handleConfirmAck()}
        onCancel={() => setPendingAckAlert(null)}
      />

      {/* Accessible Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingRuleDelete)}
        tone="danger"
        title="ยืนยันการลบกฎเฝ้าระวัง"
        description={`ต้องการลบกฎเฝ้าระวังพื้นที่ “${pendingRuleDelete?.area_name_th ?? ''}” หรือไม่?`}
        confirmLabel="ลบกฎเฝ้าระวัง"
        busy={Boolean(pendingRuleDelete && pendingActionId === `del-${pendingRuleDelete.id}`)}
        onConfirm={() => void handleConfirmDeleteRule()}
        onCancel={() => setPendingRuleDelete(null)}
      />
    </main>
  )
}

function HistorySvgChart({ points }: { points: HistoryPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="trust-note-box">
        ยังไม่มีประวัติในฐานข้อมูลสำหรับช่วงนี้ ระบบจะสะสมข้อมูลรายชั่วโมงต่อเนื่อง
      </div>
    )
  }

  if (points.length === 1) {
    const p = points[0]
    return (
      <div className="trust-note-box tabular-nums">
        <span>
          มีข้อมูลเริ่มต้น <strong>1 จุด</strong> ({p.bucket}): ค่าเฉลี่ย{' '}
          <strong>{p.avg_pm25.toFixed(1)} µg/m³</strong> — กราฟเส้นจะวาดอัตโนมัติเมื่อสะสมข้อมูลครบ 2 รอบขึ้นไป
        </span>
      </div>
    )
  }

  const width = 460
  const height = 150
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
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.avg_pm25).toFixed(1)}`
    )
    .join(' ')

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: '150px' }}>
        <path
          d={avgPath}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {points.map((p, i) => (
          <circle
            key={p.bucket}
            cx={toX(i)}
            cy={toY(p.avg_pm25)}
            r="3.2"
            fill="var(--accent-primary)"
          />
        ))}
      </svg>
      <div
        className="tabular-nums"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '0.78rem',
          color: 'var(--text-muted)',
        }}
      >
        <span>{points[0].bucket}</span>
        <span>จำนวน {points.length} จุดข้อมูล</span>
        <span>{points[points.length - 1].bucket}</span>
      </div>
    </div>
  )
}
