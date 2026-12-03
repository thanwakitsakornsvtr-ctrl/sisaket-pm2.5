import type { ReactNode } from 'react'

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

interface StatusBadgeProps {
  tone?: StatusTone
  dot?: boolean
  children: ReactNode
  className?: string
}

export function StatusBadge({
  tone = 'neutral',
  dot = true,
  children,
  className = '',
}: StatusBadgeProps) {
  return (
    <span className={`ui-badge ui-badge-${tone} ${className}`.trim()}>
      {dot && <span className="ui-badge-dot" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  )
}
