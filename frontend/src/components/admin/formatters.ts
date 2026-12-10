import type { MonitorHealthStatus } from '../../types/pm25'

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return '—'
  }
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let val = bytes / 1024
  let idx = 0
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024
    idx += 1
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`
}

export function formatUptime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) {
    return '—'
  }
  const s = Math.max(0, Math.floor(seconds))
  const days = Math.floor(s / 86400)
  const hrs = Math.floor((s % 86400) / 3600)
  const mins = Math.floor((s % 3600) / 60)
  if (days > 0) return `${days} วัน ${hrs} ชม.`
  if (hrs > 0) return `${hrs} ชม. ${mins} นาที`
  if (mins > 0) return `${mins} นาที`
  return `${s} วินาที`
}

export function formatThaiDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ms))
}

export function healthBadgeProps(status: MonitorHealthStatus): {
  tone: 'success' | 'warning' | 'danger' | 'neutral'
  label: string
} {
  switch (status) {
    case 'healthy':
      return { tone: 'success', label: 'ปกติ' }
    case 'warning':
      return { tone: 'warning', label: 'เฝ้าระวัง' }
    case 'critical':
      return { tone: 'danger', label: 'วิกฤต' }
    default:
      return { tone: 'neutral', label: 'ไม่พร้อมใช้งาน' }
  }
}
