import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Database,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react'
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
import type { AdminStatusReport, AdminUserRecord, UserRole } from '../types/pm25'

export type AdminSubTab = 'users' | 'system'

interface AdminPageProps {
  currentUserId: number
  onDataCollected: () => Promise<void>
  initialTab?: AdminSubTab
  onTabChange?: (tab: AdminSubTab) => void
}

export function AdminPage({
  currentUserId,
  onDataCollected,
  initialTab = 'users',
  onTabChange,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminSubTab>(initialTab)
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [status, setStatus] = useState<AdminStatusReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [collecting, setCollecting] = useState(false)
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
  const [collectConfirmOpen, setCollectConfirmOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<AdminUserRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRecord | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)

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
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบจัดการได้'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadAll(controller.signal)
    return () => controller.abort()
  }, [loadAll])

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

  const handleConfirmCollectNow = async () => {
    setCollecting(true)
    setDialogBusy(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminRepository.collectNow()
      setMessage(
        `ดึงข้อมูลสำเร็จ: PM2.5 +${res.pm25Rows} แถว, ลม +${res.windRows} แถว, จุดความร้อน +${res.hotspotRows} แถว`
      )
      setCollectConfirmOpen(false)
      await Promise.all([loadAll(), onDataCollected()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รันตัวเก็บข้อมูลไม่สำเร็จ')
    } finally {
      setCollecting(false)
      setDialogBusy(false)
    }
  }

  return (
    <main className="page-container section-stack">
      <section className="simple-card">
        <div className="card-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={20} style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h2 className="page-title" style={{ fontSize: '1.3rem' }}>
                จัดการระบบและบัญชีผู้ใช้
              </h2>
              <p className="subtle-meta" style={{ margin: '2px 0 0' }}>
                ควบคุมสิทธิ์เจ้าหน้าที่และตรวจสอบการทำงานของตัวเก็บข้อมูลอัตโนมัติ
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={collecting}
              onClick={() => setCollectConfirmOpen(true)}
            >
              <RefreshCw size={14} className={collecting ? 'spin' : ''} />
              {collecting ? 'กำลังเก็บข้อมูล...' : 'ดึงข้อมูลเข้าฐานข้อมูลทันที'}
            </button>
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
              aria-selected={activeTab === 'users'}
              className={`level-tab ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => handleSelectTab('users')}
            >
              <Users size={14} />
              บัญชีผู้ใช้งาน ({users.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'system'}
              className={`level-tab ${activeTab === 'system' ? 'active' : ''}`}
              onClick={() => handleSelectTab('system')}
            >
              <Database size={14} />
              สถานะฐานข้อมูล & ตัวเก็บข้อมูล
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

      {loading ? (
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
        <section className="section-stack">
          {status && (
            <>
              <div className="metric-strip" style={{ marginBottom: 0 }}>
                <div className="metric-strip-item">
                  <span className="metric-strip-label">ข้อมูล PM2.5 สะสม</span>
                  <span className="metric-strip-value">{status.counts.pm25Snapshots}</span>
                  <span className="metric-strip-meta">แถวข้อมูล</span>
                </div>
                <div className="metric-strip-item">
                  <span className="metric-strip-label">ข้อมูลลมสะสม</span>
                  <span className="metric-strip-value">{status.counts.windSnapshots}</span>
                  <span className="metric-strip-meta">แถวข้อมูล</span>
                </div>
                <div className="metric-strip-item">
                  <span className="metric-strip-label">จุดความร้อน (Hotspots)</span>
                  <span className="metric-strip-value">{status.counts.hotspotEvents}</span>
                  <span className="metric-strip-meta">
                    {status.nasaFirmsConfigured ? 'เชื่อมต่อ FIRMS แล้ว' : 'ยังไม่ตั้งค่าคีย์'}
                  </span>
                </div>
                <div className="metric-strip-item">
                  <span className="metric-strip-label">รอบเก็บอัตโนมัติ</span>
                  <span className="metric-strip-value">
                    {status.collectIntervalMinutes} นาที
                  </span>
                  <span className="metric-strip-meta">ทำงานต่อเนื่อง</span>
                </div>
              </div>

              <div className="simple-card section-stack">
                <h3 className="section-title">ประวัติการทำงานล่าสุดของตัวเก็บข้อมูล</h3>
                {status.recentRuns.length === 0 ? (
                  <EmptyState
                    title="ยังไม่มีประวัติการเก็บข้อมูล"
                    description="กดปุ่มดึงข้อมูลเข้าฐานข้อมูลทันทีเพื่อเริ่มเก็บข้อมูลรอบแรก"
                    actionLabel="ดึงข้อมูลทันที"
                    onAction={() => setCollectConfirmOpen(true)}
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>เวลาเริ่มต้น</th>
                          <th>สถานะ</th>
                          <th className="num">PM2.5</th>
                          <th className="num">ลม</th>
                          <th className="num">Hotspot</th>
                          <th>หมายเหตุ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {status.recentRuns.map((run) => (
                          <tr key={run.id}>
                            <td className="tabular-nums">{run.started_at}</td>
                            <td>
                              <StatusBadge
                                tone={run.status === 'success' ? 'success' : 'warning'}
                              >
                                {run.status}
                              </StatusBadge>
                            </td>
                            <td className="num">{run.pm25_rows}</td>
                            <td className="num">{run.wind_rows}</td>
                            <td className="num">{run.hotspot_rows}</td>
                            <td className="subtle-meta">{run.notes}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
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

      {/* Accessible Collect Now Dialog */}
      <ConfirmDialog
        open={collectConfirmOpen}
        title="ยืนยันการดึงข้อมูลเข้าฐานข้อมูลทันที"
        description="ระบบจะดึงข้อมูล PM2.5, ทิศทางลม และจุดความร้อนจากแหล่งข้อมูลภายนอกมาบันทึกลงฐานข้อมูล SQLite รอบใหม่ทันที"
        confirmLabel="เริ่มดึงข้อมูล"
        busy={collecting}
        onConfirm={() => void handleConfirmCollectNow()}
        onCancel={() => !collecting && setCollectConfirmOpen(false)}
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
