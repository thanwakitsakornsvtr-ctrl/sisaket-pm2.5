import { useState, type FormEvent } from 'react'
import { Lock, LogIn, X } from 'lucide-react'
import { authApi, setStoredToken } from '../services/apiClient'
import type { AuthUser } from '../types/pm25'

interface LoginModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (user: AuthUser) => void
}

export function LoginModal({ open, onClose, onSuccess }: LoginModalProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res = await authApi.login(username, password)
      setStoredToken(res.token)
      setUsername('')
      setPassword('')
      onSuccess(res.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="เข้าสู่ระบบสำหรับเจ้าหน้าที่และผู้ดูแลระบบ"
    >
      <div className="modal-card">
        <div className="card-header-row" style={{ marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Lock size={18} color="#0284c7" />
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>
              เข้าสู่ระบบหน่วยงาน / ผู้ดูแลระบบ
            </h2>
          </div>
          <button
            type="button"
            className="btn"
            style={{ padding: '0.25rem 0.45rem' }}
            onClick={onClose}
            aria-label="ปิดหน้าต่างเข้าสู่ระบบ"
          >
            <X size={15} />
          </button>
        </div>

        <p className="subtle-meta" style={{ margin: '0 0 0.9rem' }}>
          สำหรับเจ้าหน้าที่ (ดูแผนที่เชิงลึก, จุดความร้อน, ลม, Watchlist, รายงาน War Room)
          และแอดมิน (จัดการบัญชีผู้ใช้)
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="login-form">
          <label className="form-field">
            <span>ชื่อผู้ใช้ (Username)</span>
            <input
              type="text"
              className="filter-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="กรอกชื่อผู้ใช้"
              autoFocus
              required
            />
          </label>

          <label className="form-field">
            <span>รหัสผ่าน (Password)</span>
            <input
              type="password"
              className="filter-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่าน"
              required
            />
          </label>

          {error && (
            <div className="form-error-box" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ height: '40px', width: '100%' }}
            disabled={submitting}
          >
            <LogIn size={15} />
            {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  )
}
