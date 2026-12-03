import { useEffect, useState, type FormEvent } from 'react'
import { Lock, LogIn, X } from 'lucide-react'
import { authRepository } from '../services/agency/agencyRepository'
import { setStoredToken } from '../services/client'
import type { AuthUser } from '../types/pm25'

interface LoginModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (user: AuthUser) => void
  sessionMessage?: string | null
}

export function LoginModal({
  open,
  onClose,
  onSuccess,
  sessionMessage,
}: LoginModalProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setError(null)
      setPassword('')
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, submitting, onClose])

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await authRepository.login(username.trim(), password)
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
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="เข้าสู่ระบบสำหรับเจ้าหน้าที่และผู้ดูแลระบบ"
      >
        <div className="card-header-row" style={{ marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2 className="modal-title">เข้าสู่ระบบหน่วยงาน</h2>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="ปิดหน้าต่างเข้าสู่ระบบ"
          >
            <X size={16} />
          </button>
        </div>

        <p className="subtle-meta" style={{ margin: '0 0 16px' }}>
          สำหรับเจ้าหน้าที่เฝ้าระวังคุณภาพอากาศและผู้ดูแลระบบ
        </p>

        {sessionMessage && (
          <div className="partial-banner partial-banner-warning" role="status" style={{ marginBottom: '12px' }}>
            <span>{sessionMessage}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="login-form">
          <label className="form-field">
            <span>ชื่อผู้ใช้</span>
            <input
              type="text"
              className="filter-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="กรอกชื่อผู้ใช้"
              autoComplete="username"
              autoFocus
              required
            />
          </label>

          <label className="form-field">
            <span>รหัสผ่าน</span>
            <input
              type="password"
              className="filter-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่าน"
              autoComplete="current-password"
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
            style={{ minHeight: '42px', width: '100%' }}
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
