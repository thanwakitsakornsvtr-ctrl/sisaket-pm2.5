import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  inputLabel?: string
  inputType?: 'text' | 'password'
  inputPlaceholder?: string
  minInputLength?: number
  busy?: boolean
  onConfirm: (inputValue?: string) => Promise<void> | void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'ยืนยัน',
  cancelLabel = 'ยกเลิก',
  tone = 'primary',
  inputLabel,
  inputType = 'text',
  inputPlaceholder,
  minInputLength = 0,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [inputVal, setInputVal] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setInputVal('')
      setLocalError(null)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onCancel])

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (inputLabel && minInputLength > 0 && inputVal.length < minInputLength) {
      setLocalError(`กรุณากรอกอย่างน้อย ${minInputLength} ตัวอักษร`)
      return
    }
    setLocalError(null)
    await onConfirm(inputLabel ? inputVal : undefined)
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-header-row" style={{ marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {tone === 'danger' && (
              <AlertTriangle size={18} style={{ color: 'var(--status-danger)' }} />
            )}
            <h2 className="modal-title">{title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onCancel}
            disabled={busy}
            aria-label="ปิดหน้าต่างยืนยัน"
          >
            <X size={16} />
          </button>
        </div>

        <p className="subtle-meta" style={{ margin: '0 0 16px', lineHeight: 1.6 }}>
          {description}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)}>
          {inputLabel && (
            <label className="form-field" style={{ marginBottom: '12px' }}>
              <span>{inputLabel}</span>
              <input
                type={inputType}
                className="filter-input"
                value={inputVal}
                placeholder={inputPlaceholder}
                onChange={(e) => setInputVal(e.target.value)}
                autoFocus
                required
              />
            </label>
          )}

          {localError && (
            <div className="form-error-box" role="alert" style={{ marginBottom: '12px' }}>
              {localError}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onCancel} disabled={busy}>
              {cancelLabel}
            </button>
            <button
              type="submit"
              className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
              disabled={busy}
            >
              {busy ? 'กำลังดำเนินการ...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
