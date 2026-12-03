import type { ReactNode } from 'react'
import { AlertCircle, AlertTriangle, Inbox, Lock, RefreshCw } from 'lucide-react'

interface LoadingSkeletonProps {
  variant?: 'portal' | 'workspace' | 'table' | 'map'
  message?: string
}

export function LoadingSkeleton({
  variant = 'workspace',
  message = 'กำลังโหลดข้อมูล...',
}: LoadingSkeletonProps) {
  if (variant === 'portal') {
    return (
      <div className="page-container page-container-narrow" aria-busy="true" aria-label={message}>
        <div className="skeleton-card" style={{ height: 108, marginBottom: '16px' }} />
        <div className="overview-top-grid">
          <div className="skeleton-card" style={{ height: 220 }} />
          <div className="skeleton-card" style={{ height: 220 }} />
        </div>
        <div className="skeleton-card" style={{ height: 240, marginTop: '16px' }} />
      </div>
    )
  }

  if (variant === 'table') {
    return (
      <div className="skeleton-stack" aria-busy="true" aria-label={message}>
        <div className="skeleton-line" style={{ height: 36, width: '100%' }} />
        <div className="skeleton-line" style={{ height: 42, width: '100%' }} />
        <div className="skeleton-line" style={{ height: 42, width: '100%' }} />
        <div className="skeleton-line" style={{ height: 42, width: '92%' }} />
      </div>
    )
  }

  if (variant === 'map') {
    return (
      <div className="loading-screen" aria-busy="true">
        <div className="skeleton-card" style={{ width: 'min(480px, 92%)', height: 220 }} />
        <div className="subtle-meta">{message}</div>
      </div>
    )
  }

  return (
    <div className="page-container" aria-busy="true" aria-label={message}>
      <div className="overview-top-grid">
        <div className="skeleton-card" style={{ height: 196 }} />
        <div className="skeleton-card" style={{ height: 196 }} />
      </div>
      <div className="skeleton-card" style={{ height: 64, marginBottom: '16px' }} />
      <div className="cards-grid">
        <div className="skeleton-card" style={{ height: 132 }} />
        <div className="skeleton-card" style={{ height: 132 }} />
        <div className="skeleton-card" style={{ height: 132 }} />
      </div>
    </div>
  )
}

interface EmptyStateProps {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  icon?: ReactNode
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="state-box" role="status">
      <div className="state-box-icon" aria-hidden="true">
        {icon ?? <Inbox size={22} />}
      </div>
      <h3 className="state-box-title">{title}</h3>
      <p className="state-box-desc">{description}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-secondary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  onBack?: () => void
  backLabel?: string
}

export function ErrorState({
  title = 'ไม่สามารถโหลดข้อมูลได้',
  message,
  onRetry,
  onBack,
  backLabel = 'กลับหน้าหลัก',
}: ErrorStateProps) {
  return (
    <div className="state-box state-box-error" role="alert">
      <div className="state-box-icon state-box-icon-danger" aria-hidden="true">
        <AlertCircle size={22} />
      </div>
      <h3 className="state-box-title">{title}</h3>
      <p className="state-box-desc">{message}</p>
      <div className="state-box-actions">
        {onRetry && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <RefreshCw size={14} />
            ลองใหม่อีกครั้ง
          </button>
        )}
        {onBack && (
          <button type="button" className="btn" onClick={onBack}>
            {backLabel}
          </button>
        )}
      </div>
    </div>
  )
}

interface PartialBannerProps {
  message: string
  timestampLabel?: string
  onRetry?: () => void
  tone?: 'warning' | 'info'
}

export function PartialBanner({
  message,
  timestampLabel,
  onRetry,
  tone = 'warning',
}: PartialBannerProps) {
  return (
    <div className={`partial-banner partial-banner-${tone}`} role="status">
      <div className="partial-banner-content">
        <AlertTriangle size={16} aria-hidden="true" />
        <span>
          {message}
          {timestampLabel ? ` • อัปเดตล่าสุด: ${timestampLabel}` : ''}
        </span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <RefreshCw size={13} />
          โหลดซ้ำ
        </button>
      )}
    </div>
  )
}

interface RestrictedStateProps {
  title?: string
  reason: string
  onBack: () => void
  backLabel?: string
}

export function RestrictedState({
  title = 'ไม่มีสิทธิ์เข้าถึงหน้านี้',
  reason,
  onBack,
  backLabel = 'กลับหน้าภาพรวม',
}: RestrictedStateProps) {
  return (
    <main className="page-container page-container-narrow">
      <div className="state-box state-box-restricted" role="alert">
        <div className="state-box-icon state-box-icon-warning" aria-hidden="true">
          <Lock size={22} />
        </div>
        <h2 className="state-box-title">{title}</h2>
        <p className="state-box-desc">{reason}</p>
        <div className="state-box-actions">
          <button type="button" className="btn btn-primary" onClick={onBack}>
            {backLabel}
          </button>
        </div>
      </div>
    </main>
  )
}
