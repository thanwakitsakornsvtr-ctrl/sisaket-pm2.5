import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  Database,
  KeyRound,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react'
import { adminApi } from '../services/apiClient'
import type { AdminStatusReport, AdminUserRecord, UserRole } from '../types/pm25'

interface AdminPageProps {
  currentUserId: number
  onDataCollected: () => Promise<void>
}

export function AdminPage({ currentUserId, onDataCollected }: AdminPageProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [status, setStatus] = useState<AdminStatusReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [collecting, setCollecting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // New user form
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('user')
  const [fullName, setFullName] = useState('')
  const [organization, setOrganization] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [uRes, sRes] = await Promise.all([
        adminApi.users(),
        adminApi.status(),
      ])
      setUsers(uRes.users)
      setStatus(sRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'โหลดข้อมูลแอดมินไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    setMessage(null)
    setError(null)
    try {
      await adminApi.createUser({
        username,
        password,
        role,
        fullName,
        organization,
      })
      setUsername('')
      setPassword('')
      setFullName('')
      setOrganization('')
      setMessage('สร้างบัญชีผู้ใช้ใหม่เรียบร้อยแล้ว')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้างบัญชีไม่สำเร็จ')
    }
  }

  const handleToggleActive = async (u: AdminUserRecord) => {
    setError(null)
    try {
      await adminApi.updateUser(u.id, { isActive: u.is_active !== 1 })
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ')
    }
  }

  const handleResetPassword = async (u: AdminUserRecord) => {
    const nextPw = window.prompt(
      `ตั้งรหัสผ่านใหม่สำหรับ ${u.username} (อย่างน้อย 6 ตัวอักษร):`
    )
    if (!nextPw) return
    if (nextPw.length < 6) {
      setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      return
    }
    try {
      await adminApi.updateUser(u.id, { password: nextPw })
      setMessage(`รีเซ็ตรหัสผ่านของ ${u.username} เรียบร้อยแล้ว`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รีเซ็ตรหัสผ่านไม่สำเร็จ')
    }
  }

  const handleDeleteUser = async (u: AdminUserRecord) => {
    if (!window.confirm(`ยืนยันลบบัญชี "${u.username}" ?`)) return
    try {
      await adminApi.deleteUser(u.id)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบบัญชีไม่สำเร็จ')
    }
  }

  const handleCollectNow = async () => {
    setCollecting(true)
    setMessage(null)
    setError(null)
    try {
      const res = await adminApi.collectNow()
      setMessage(
        `ดึงข้อมูลสำเร็จ: PM2.5 +${res.pm25Rows} แถว, ลม +${res.windRows} แถว, Hotspot +${res.hotspotRows} แถว (${res.notes})`
      )
      await Promise.all([loadAll(), onDataCollected()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รัน Collector ไม่สำเร็จ')
    } finally {
      setCollecting(false)
    }
  }

  return (
    <main className="page-container">
      <section className="simple-card" style={{ marginBottom: '1rem' }}>
        <div className="card-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={20} color="#0284c7" />
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
              จัดการบัญชีผู้ใช้งาน & ฐานข้อมูล (Admin Console)
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={collecting}
            onClick={() => void handleCollectNow()}
          >
            <RefreshCw size={14} className={collecting ? 'spin' : ''} />
            {collecting ? 'กำลังเก็บข้อมูล...' : 'สั่งเก็บข้อมูลลง SQLite ทันที'}
          </button>
        </div>
        {message && (
          <div className="public-status-note" style={{ marginTop: '0.65rem' }}>
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="form-error-box" style={{ marginTop: '0.65rem' }}>
            {error}
          </div>
        )}
      </section>

      <section className="overview-top-grid">
        {/* Create User Form */}
        <div className="simple-card">
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
            สร้างบัญชี User / Admin ใหม่
          </h3>
          <form onSubmit={(e) => void handleCreateUser(e)} className="admin-user-form">
            <input
              type="text"
              className="filter-input"
              placeholder="Username (เช่น sso_kantharalak)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              type="password"
              className="filter-input"
              placeholder="รหัสผ่าน (≥ 6 ตัวอักษร)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <input
              type="text"
              className="filter-input"
              placeholder="ชื่อ-นามสกุล"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <input
              type="text"
              className="filter-input"
              placeholder="หน่วยงาน (เช่น สสอ.กันทรลักษ์)"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
            />
            <select
              className="filter-select"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              <option value="user">User (เจ้าหน้าที่หน่วยงาน)</option>
              <option value="admin">Admin (ผู้ดูแลระบบ)</option>
            </select>
            <button type="submit" className="btn btn-primary" style={{ height: '38px' }}>
              <Plus size={14} />
              สร้างบัญชี
            </button>
          </form>
        </div>

        {/* SQLite & Collector Health */}
        <div className="simple-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
            <Database size={17} color="#0f766e" />
            <h3 style={{ margin: 0, fontSize: '1rem' }}>
              สถานะฐานข้อมูล SQLite & Scheduled Collector
            </h3>
          </div>
          {status ? (
            <div className="schema-list">
              <div className="schema-row">
                <code className="schema-key">PM2.5 Snapshots</code>
                <span className="schema-desc">{status.counts.pm25Snapshots} แถว</span>
              </div>
              <div className="schema-row">
                <code className="schema-key">Wind Snapshots</code>
                <span className="schema-desc">{status.counts.windSnapshots} แถว</span>
              </div>
              <div className="schema-row">
                <code className="schema-key">Hotspot Events</code>
                <span className="schema-desc">
                  {status.counts.hotspotEvents} จุด ({status.nasaFirmsConfigured ? 'FIRMS Key พร้อม' : 'รอ FIRMS Key'})
                </span>
              </div>
              <div className="schema-row">
                <code className="schema-key">รอบเก็บอัตโนมัติ</code>
                <span className="schema-desc">ทุก {status.collectIntervalMinutes} นาที</span>
              </div>
            </div>
          ) : (
            <div className="subtle-meta">กำลังโหลด...</div>
          )}
        </div>
      </section>

      {/* Users Table */}
      <section className="simple-card" style={{ marginBottom: '1rem' }}>
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '1rem' }}>
          บัญชีผู้ใช้งานทั้งหมดในระบบ ({users.length})
        </h3>
        {loading ? (
          <div className="subtle-meta">กำลังโหลด...</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Username</th>
                  <th>ชื่อ-นามสกุล</th>
                  <th>หน่วยงาน</th>
                  <th>บทบาท</th>
                  <th>สถานะ</th>
                  <th>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>
                      <strong>{u.username}</strong>
                    </td>
                    <td>{u.full_name}</td>
                    <td>{u.organization || '-'}</td>
                    <td>
                      <span className={`status-pill ${u.role === 'admin' ? 'fallback' : 'live'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      {u.is_active === 1 ? (
                        <span style={{ color: '#15803d', fontWeight: 600 }}>ใช้งานอยู่</span>
                      ) : (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>ถูกระงับ</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.22rem 0.5rem', fontSize: '0.74rem' }}
                          disabled={u.id === currentUserId}
                          onClick={() => void handleToggleActive(u)}
                          title={u.is_active === 1 ? 'ระงับบัญชี' : 'เปิดใช้งาน'}
                        >
                          {u.is_active === 1 ? <UserX size={13} /> : <UserCheck size={13} />}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.22rem 0.5rem', fontSize: '0.74rem' }}
                          onClick={() => void handleResetPassword(u)}
                          title="เปลี่ยนรหัสผ่าน"
                        >
                          <KeyRound size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '0.22rem 0.5rem', fontSize: '0.74rem' }}
                          disabled={u.id === currentUserId}
                          onClick={() => void handleDeleteUser(u)}
                          title="ลบบัญชี"
                        >
                          <Trash2 size={13} color="#dc2626" />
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
    </main>
  )
}
