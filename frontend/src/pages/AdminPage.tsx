import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Activity,
  Database,
  KeyRound,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react'
import {
  AdminMonitoringPanel,
  type MonitorLayerTab,
} from '../components/admin/AdminMonitoringPanel'
import { AdminMaintenancePanel } from '../components/admin/AdminMaintenancePanel'
import { healthBadgeProps } from '../components/admin/formatters'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../components/ui/PageState'
import { SlideOverDrawer } from '../components/ui/SlideOverDrawer'
import { StatusBadge } from '../components/ui/StatusBadge'
import { adminRepository } from '../services/admin/adminRepository'
import { isAbortError } from '../services/client'
import type {
  AdminStatusReport,
  AdminUserRecord,
  ApplicationMetrics,
  ContainersMetrics,
  DependenciesMetrics,
  InfrastructureMetrics,
  MonitoringOverview,
  UserRole,
} from '../types/pm25'

export type AdminSubTab = 'monitoring' | 'maintenance' | 'users'

interface AdminPageProps {
  currentUserId: number
  onDataCollected: () => Promise<void>
  initialTab?: AdminSubTab
  onTabChange?: (tab: AdminSubTab) => void
  refreshTrigger?: number
}

export function AdminPage({
  currentUserId,
  onDataCollected,
  initialTab = 'monitoring',
  onTabChange,
  refreshTrigger = 0,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminSubTab>(initialTab)
  const [activeLayer, setActiveLayer] = useState<MonitorLayerTab>('infra')
  const [autoRefresh, setAutoRefresh] = useState(true)

  // Monitoring state (4 layers)
  const [overview, setOverview] = useState<MonitoringOverview | null>(null)
  const [infra, setInfra] = useState<InfrastructureMetrics | null>(null)
  const [containers, setContainers] = useState<ContainersMetrics | null>(null)
  const [appMetrics, setAppMetrics] = useState<ApplicationMetrics | null>(null)
  const [dependencies, setDependencies] = useState<DependenciesMetrics | null>(null)
  const [monitorLoading, setMonitorLoading] = useState(true)
  const [monitorError, setMonitorError] = useState<string | null>(null)
  const [probingDeps, setProbingDeps] = useState(false)

  // Users & DB status state
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [status, setStatus] = useState<AdminStatusReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [collecting, setCollecting] = useState(false)
  const [maintenanceBusy, setMaintenanceBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [busyUserId, setBusyUserId] = useState<number | null>(null)

  // Create user drawer
  const [createOpen, setCreateOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('user')
  const [fullName, setFullName] = useState('')
  const [organization, setOrganization] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Accessible Dialog states (replacing window.prompt & window.confirm)
  const [toggleTarget, setToggleTarget] = useState<AdminUserRecord | null>(null)
  const [resetTarget, setResetTarget] = useState<AdminUserRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRecord | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)

  useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  const handleSelectTab = (tab: AdminSubTab) => {
    setActiveTab(tab)
    onTabChange?.(tab)
  }

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setLoadError(null)
    try {
      const [uRes, sRes] = await Promise.all([
        adminRepository.users(signal),
        adminRepository.status(signal),
      ])
      setUsers(uRes.users)
      setStatus(sRes)
    } catch (err) {
      if (isAbortError(err)) return
      setLoadError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลผู้ดูแลระบบได้'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  const loadMonitoring = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!silent) {
        setMonitorLoading(true)
      }
      setMonitorError(null)
      try {
        const [ov, inf, cnt, app, deps] = await Promise.all([
          adminRepository.monitoringOverview(signal),
          adminRepository.monitoringInfrastructure(signal),
          adminRepository.monitoringContainers(false, signal),
          adminRepository.monitoringApplication(signal),
          adminRepository.monitoringDependencies(false, signal),
        ])
        setOverview(ov)
        setInfra(inf)
        setContainers(cnt)
        setAppMetrics(app)
        setDependencies(deps)
      } catch (err) {
        if (isAbortError(err)) return
        setMonitorError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลมอนิเตอร์ระบบได้'
        )
      } finally {
        if (!silent) {
          setMonitorLoading(false)
        }
      }
    },
    []
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadAll(controller.signal)
    void loadMonitoring(controller.signal)
    return () => controller.abort()
  }, [loadAll, loadMonitoring])

  useEffect(() => {
    if (refreshTrigger <= 0) return
    const controller = new AbortController()
    void loadAll(controller.signal)
    void loadMonitoring(controller.signal, true)
    return () => controller.abort()
  }, [refreshTrigger, loadAll, loadMonitoring])

  useEffect(() => {
    if (activeTab !== 'monitoring' || !autoRefresh) return
    const timer = window.setInterval(() => {
      void loadMonitoring(undefined, true)
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [activeTab, autoRefresh, loadMonitoring])

  const handleProbeDependencies = async () => {
    setProbingDeps(true)
    setError(null)
    try {
      const [deps, ov] = await Promise.all([
        adminRepository.monitoringDependencies(true),
        adminRepository.monitoringOverview(),
      ])
      setDependencies(deps)
      setOverview(ov)
      setMessage('ทดสอบ DNS, SSL และปลายทางบริการภายนอกครบถ้วนแล้ว')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ทดสอบบริการภายนอกไม่สำเร็จ'
      )
    } finally {
      setProbingDeps(false)
    }
  }

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        (u.organization || '').toLowerCase().includes(q)
    )
  }, [users, searchQuery])

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      setCreateError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }
    setCreating(true)
    setCreateError(null)
    setMessage(null)
    setError(null)
    try {
      await adminRepository.createUser({
        username: username.trim(),
        password,
        role,
        fullName: fullName.trim(),
        organization: organization.trim(),
      })
      setUsername('')
      setPassword('')
      setFullName('')
      setOrganization('')
      setRole('user')
      setCreateOpen(false)
      setMessage('สร้างบัญชีผู้ใช้ใหม่เรียบร้อยแล้ว')
      await loadAll()
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'สร้างบัญชีไม่สำเร็จ')
    } finally {
      setCreating(false)
    }
  }

  const handleConfirmToggleActive = async () => {
    if (!toggleTarget) return
    const u = toggleTarget
    setDialogBusy(true)
    setBusyUserId(u.id)
    setError(null)
    setMessage(null)
    try {
      await adminRepository.updateUser(u.id, { isActive: u.is_active !== 1 })
      setMessage(
        u.is_active === 1
          ? `ระงับการใช้งานบัญชี "${u.username}" แล้ว`
          : `เปิดใช้งานบัญชี "${u.username}" แล้ว`
      )
      setToggleTarget(null)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ')
    } finally {
      setBusyUserId(null)
      setDialogBusy(false)
    }
  }

  const handleConfirmResetPassword = async (nextPw?: string) => {
    if (!resetTarget || !nextPw) return
    setDialogBusy(true)
    setError(null)
    setMessage(null)
    try {
      await adminRepository.updateUser(resetTarget.id, { password: nextPw })
      setMessage(`เปลี่ยนรหัสผ่านของ "${resetTarget.username}" เรียบร้อยแล้ว`)
      setResetTarget(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ')
    } finally {
      setDialogBusy(false)
    }
  }

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return
    setDialogBusy(true)
    setError(null)
    setMessage(null)
    try {
      await adminRepository.deleteUser(deleteTarget.id)
      setMessage(`ลบบัญชี "${deleteTarget.username}" เรียบร้อยแล้ว`)
      setDeleteTarget(null)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบบัญชีไม่สำเร็จ')
    } finally {
      setDialogBusy(false)
    }
  }

  const handleCollectNow = async () => {
    setCollecting(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminRepository.collectNow()
      setMessage(
        `ดึงข้อมูลสำเร็จ: PM2.5 +${res.pm25Rows} แถว, ลม +${res.windRows} แถว, จุดความร้อน +${res.hotspotRows} แถว`
      )
      await Promise.all([loadAll(), loadMonitoring(undefined, true), onDataCollected()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รันตัวเก็บข้อมูลไม่สำเร็จ')
    } finally {
      setCollecting(false)
    }
  }

  const handleWalCheckpoint = async () => {
    setMaintenanceBusy(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminRepository.walCheckpoint()
      setMessage(
        `WAL Checkpoint สำเร็จ: รวม ${res.checkpointedFrames}/${res.logFrames} frames • ขนาดไฟล์ WAL คงเหลือ ${res.walBytes} bytes`
      )
      await Promise.all([loadAll(), loadMonitoring(undefined, true)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ทำ WAL Checkpoint ไม่สำเร็จ')
    } finally {
      setMaintenanceBusy(false)
    }
  }

  const handleIntegrityCheck = async () => {
    setMaintenanceBusy(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminRepository.integrityCheck()
      if (res.ok) {
        setMessage(
          `ตรวจความสมบูรณ์ SQLite ผ่าน (${res.result}) • ใช้เวลา ${res.durationMs} ms`
        )
      } else {
        setError(`ผลการตรวจ SQLite: ${res.result}`)
      }
      await loadMonitoring(undefined, true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ตรวจความสมบูรณ์ SQLite ไม่สำเร็จ')
    } finally {
      setMaintenanceBusy(false)
    }
  }

  const handlePruneData = async (retentionDays: number) => {
    setMaintenanceBusy(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminRepository.pruneData(retentionDays)
      const totalDeleted =
        res.deleted.metricsRows +
        res.deleted.collectorRuns +
        res.deleted.alertLogs
      setMessage(
        `ล้างบันทึกเก่ากว่า ${res.retentionDays} วันเรียบร้อยแล้ว (ลบ ${totalDeleted} แถว: Metrics ${res.deleted.metricsRows}, Collector ${res.deleted.collectorRuns}, Alerts ${res.deleted.alertLogs})`
      )
      await Promise.all([loadAll(), loadMonitoring(undefined, true)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ล้างบันทึกเก่าไม่สำเร็จ')
    } finally {
      setMaintenanceBusy(false)
    }
  }

  const overallBadge = overview ? healthBadgeProps(overview.overallStatus) : null

  return (
    <main className="page-container section-stack">
      <section className="simple-card">
        <div className="card-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={20} style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h2 className="page-title" style={{ fontSize: '1.3rem' }}>
                ศูนย์บำรุงรักษาและมอนิเตอร์ระบบ
              </h2>
              <p className="subtle-meta" style={{ margin: '2px 0 0' }}>
                ติดตามสถานะเซิร์ฟเวอร์ Docker แอปพลิเคชัน บริการภายนอก และจัดการสิทธิ์ผู้ใช้งาน
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            {overallBadge && (
              <StatusBadge tone={overallBadge.tone}>
                ภาพรวมระบบ: {overallBadge.label}
              </StatusBadge>
            )}
            {activeTab === 'users' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setCreateError(null)
                  setCreateOpen(true)
                }}
              >
                <Plus size={14} />
                สร้างบัญชีใหม่
              </button>
            )}
          </div>
        </div>

        <div style={{ marginTop: '16px' }}>
          <div className="level-tabs" role="tablist" aria-label="หมวดหมู่ผู้ดูแลระบบ">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monitoring'}
              className={`level-tab ${activeTab === 'monitoring' ? 'active' : ''}`}
              onClick={() => handleSelectTab('monitoring')}
            >
              <Activity size={14} />
              มอนิเตอร์ระบบ (4 เลเยอร์)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'maintenance'}
              className={`level-tab ${activeTab === 'maintenance' ? 'active' : ''}`}
              onClick={() => handleSelectTab('maintenance')}
            >
              <Database size={14} />
              บำรุงรักษาฐานข้อมูล & ตัวเก็บข้อมูล
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'users'}
              className={`level-tab ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => handleSelectTab('users')}
            >
              <Users size={14} />
              บัญชีผู้ใช้งาน ({users.length})
            </button>
          </div>
        </div>
      </section>

      {message && (
        <div className="public-status-note" style={{ marginTop: 0 }} role="status">
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="form-error-box" role="alert">
          {error}
        </div>
      )}

      {activeTab === 'monitoring' ? (
        <AdminMonitoringPanel
          activeLayer={activeLayer}
          onSelectLayer={setActiveLayer}
          overview={overview}
          infra={infra}
          containers={containers}
          appMetrics={appMetrics}
          dependencies={dependencies}
          loading={monitorLoading}
          error={monitorError}
          probingDeps={probingDeps}
          autoRefresh={autoRefresh}
          onToggleAutoRefresh={setAutoRefresh}
          onRefreshAll={() => void loadMonitoring()}
          onProbeDependencies={() => void handleProbeDependencies()}
        />
      ) : loading ? (
        <LoadingSkeleton variant="table" message="กำลังโหลดข้อมูลผู้ดูแลระบบ..." />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => void loadAll()} />
      ) : activeTab === 'users' ? (
        <section className="simple-card section-stack">
          <div className="list-toolbar" style={{ marginBottom: 0 }}>
            <h3 className="section-title tabular-nums">
              รายชื่อบัญชีในระบบ ({filteredUsers.length})
            </h3>
            <div className="search-box-inline">
              <Search size={14} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                type="text"
                aria-label="ค้นหาบัญชีผู้ใช้"
                placeholder="ค้นหาชื่อผู้ใช้ หรือหน่วยงาน..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: '24px', minWidth: '24px', padding: '0 2px' }}
                  onClick={() => setSearchQuery('')}
                  aria-label="ล้างคำค้นหา"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <EmptyState
              title={users.length === 0 ? 'ยังไม่มีบัญชีผู้ใช้ในระบบ' : 'ไม่พบบัญชีที่ค้นหา'}
              description={
                users.length === 0
                  ? 'สร้างบัญชีเจ้าหน้าที่หรือผู้ดูแลระบบเพื่อเริ่มใช้งาน'
                  : `ไม่พบบัญชีที่ตรงกับ “${searchQuery}”`
              }
              actionLabel={users.length === 0 ? 'สร้างบัญชีแรก' : 'ล้างคำค้นหา'}
              onAction={() =>
                users.length === 0 ? setCreateOpen(true) : setSearchQuery('')
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ชื่อผู้ใช้</th>
                    <th>ชื่อ-นามสกุล / หน่วยงาน</th>
                    <th>บทบาท</th>
                    <th>สถานะ</th>
                    <th className="num">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.username}</strong>
                        <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                          #{u.id}
                        </div>
                      </td>
                      <td>
                        <div>{u.full_name}</div>
                        <div className="subtle-meta">{u.organization || 'ไม่ระบุหน่วยงาน'}</div>
                      </td>
                      <td>
                        <StatusBadge tone={u.role === 'admin' ? 'info' : 'neutral'} dot={false}>
                          {u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่'}
                        </StatusBadge>
                      </td>
                      <td>
                        <StatusBadge tone={u.is_active === 1 ? 'success' : 'danger'}>
                          {u.is_active === 1 ? 'ใช้งานอยู่' : 'ถูกระงับ'}
                        </StatusBadge>
                      </td>
                      <td className="num">
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={u.id === currentUserId || busyUserId === u.id}
                            onClick={() => setToggleTarget(u)}
                            aria-label={
                              u.is_active === 1
                                ? `ระงับบัญชี ${u.username}`
                                : `เปิดใช้งานบัญชี ${u.username}`
                            }
                            title={u.is_active === 1 ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'}
                          >
                            {u.is_active === 1 ? <UserX size={14} /> : <UserCheck size={14} />}
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={busyUserId === u.id}
                            onClick={() => setResetTarget(u)}
                            aria-label={`เปลี่ยนรหัสผ่าน ${u.username}`}
                            title="เปลี่ยนรหัสผ่าน"
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            disabled={u.id === currentUserId || busyUserId === u.id}
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`ลบบัญชี ${u.username}`}
                            title="ลบบัญชี"
                          >
                            <Trash2 size={14} style={{ color: 'var(--status-danger)' }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <AdminMaintenancePanel
          status={status}
          collecting={collecting}
          busyAction={maintenanceBusy}
          onCollectNow={handleCollectNow}
          onWalCheckpoint={handleWalCheckpoint}
          onIntegrityCheck={handleIntegrityCheck}
          onPruneData={handlePruneData}
        />
      )}

      {/* Slide-Over Drawer: Create User */}
      <SlideOverDrawer
        open={createOpen}
        title="สร้างบัญชีผู้ใช้ใหม่"
        subtitle="กำหนดสิทธิ์การเข้าถึงสำหรับเจ้าหน้าที่หน่วยงานหรือผู้ดูแลระบบ"
        onClose={() => !creating && setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreateUser(e)} className="login-form form-narrow">
          <label className="form-field">
            <span>ชื่อผู้ใช้ (Username)</span>
            <input
              type="text"
              className="filter-input"
              placeholder="เช่น sso_kantharalak"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              required
            />
          </label>

          <label className="form-field">
            <span>รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)</span>
            <input
              type="password"
              className="filter-input"
              placeholder="กรอกรหัสผ่าน"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </label>

          <label className="form-field">
            <span>ชื่อ-นามสกุล</span>
            <input
              type="text"
              className="filter-input"
              placeholder="กรอกชื่อ-นามสกุล"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </label>

          <label className="form-field">
            <span>หน่วยงาน</span>
            <input
              type="text"
              className="filter-input"
              placeholder="เช่น สสอ.กันทรลักษ์"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span>บทบาท</span>
            <select
              className="filter-select"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              <option value="user">เจ้าหน้าที่หน่วยงาน (User)</option>
              <option value="admin">ผู้ดูแลระบบ (Admin)</option>
            </select>
          </label>

          {createError && (
            <div className="form-error-box" role="alert">
              {createError}
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              ยกเลิก
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              <Plus size={14} />
              {creating ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชี'}
            </button>
          </div>
        </form>
      </SlideOverDrawer>

      {/* Accessible Password Reset Dialog */}
      <ConfirmDialog
        open={Boolean(resetTarget)}
        title={`เปลี่ยนรหัสผ่าน: ${resetTarget?.username ?? ''}`}
        description="กรอกรหัสผ่านใหม่ความยาวอย่างน้อย 6 ตัวอักษร"
        confirmLabel="บันทึกรหัสผ่าน"
        inputLabel="รหัสผ่านใหม่"
        inputType="password"
        inputPlaceholder="อย่างน้อย 6 ตัวอักษร"
        minInputLength={6}
        busy={dialogBusy}
        onConfirm={(pw) => void handleConfirmResetPassword(pw)}
        onCancel={() => setResetTarget(null)}
      />

      {/* Accessible Toggle User Status Dialog */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        tone={toggleTarget?.is_active === 1 ? 'danger' : 'primary'}
        title={
          toggleTarget?.is_active === 1
            ? 'ยืนยันการระงับบัญชีผู้ใช้'
            : 'ยืนยันการเปิดใช้งานบัญชีผู้ใช้'
        }
        description={
          toggleTarget?.is_active === 1
            ? `ต้องการระงับสิทธิ์การเข้าสู่ระบบของ “${toggleTarget?.username ?? ''}” (${toggleTarget?.full_name ?? ''}) ชั่วคราวหรือไม่?`
            : `ต้องการเปิดสิทธิ์การเข้าสู่ระบบให้บัญชี “${toggleTarget?.username ?? ''}” กลับมาใช้งานได้หรือไม่?`
        }
        confirmLabel={toggleTarget?.is_active === 1 ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
        busy={dialogBusy}
        onConfirm={() => void handleConfirmToggleActive()}
        onCancel={() => setToggleTarget(null)}
      />

      {/* Accessible Delete User Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="ยืนยันการลบบัญชีผู้ใช้"
        description={`ต้องการลบบัญชี “${deleteTarget?.username ?? ''}” (${deleteTarget?.full_name ?? ''}) ออกจากระบบอย่างถาวรหรือไม่?`}
        confirmLabel="ลบบัญชี"
        busy={dialogBusy}
        onConfirm={() => void handleConfirmDeleteUser()}
        onCancel={() => setDeleteTarget(null)}
      />
    </main>
  )
}
