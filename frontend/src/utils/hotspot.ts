import type { HotspotTimeWindow } from '../types/pm25'

export type HotspotFrpLevelKey =
  | 'low'
  | 'moderate'
  | 'high'
  | 'extreme'
  | 'unknown'

export const HOTSPOT_REALTIME_NOTICE_TH =
  'ข้อมูลจุดความร้อนเป็นแบบ Near Real-Time — จุดที่ปรากฏอาจเป็นเหตุการณ์ที่เกิดแล้วประมาณ 1–4 ชั่วโมง (ขึ้นกับรอบโคจรดาวเทียมและการประมวลผล)'

export const HOTSPOT_TIME_WINDOWS: Array<{
  id: HotspotTimeWindow
  label: string
  shortLabel: string
  hours: number | null
}> = [
  { id: 'all', label: 'ทั้งหมดที่มี', shortLabel: 'ทั้งหมด', hours: null },
  { id: '6h', label: '6 ชม. ล่าสุด', shortLabel: '6 ชม.', hours: 6 },
  { id: '12h', label: '12 ชม. ล่าสุด', shortLabel: '12 ชม.', hours: 12 },
  { id: '24h', label: '24 ชม. (1 วัน)', shortLabel: '24 ชม.', hours: 24 },
  { id: '48h', label: '48 ชม. (2 วัน)', shortLabel: '48 ชม.', hours: 48 },
  { id: '72h', label: '72 ชม. (3 วัน)', shortLabel: '3 วัน', hours: 72 },
]

export interface HotspotThaiTimeInfo {
  thaiDateTime: string
  thaiShort: string
  utcLabel: string
  relativeTh: string
  epochMs: number | null
}

/** Parse NASA FIRMS UTC acq_datetime or acq_date + acq_time into UTC epoch milliseconds. */
export function parseHotspotUtcEpoch(
  acqDate: string,
  acqTime: string,
  acqDatetime?: string
): number | null {
  if (acqDatetime) {
    const ms = Date.parse(acqDatetime)
    if (Number.isFinite(ms)) return ms
  }
  if (!acqDate) return null
  const padded = String(acqTime || '0000').padStart(4, '0')
  const iso = `${acqDate}T${padded.slice(0, 2)}:${padded.slice(2, 4)}:00Z`
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : null
}

/** Format NASA FIRMS UTC acquisition timestamp into Thai local time (ICT +7) with relative age. */
export function formatHotspotThaiTime(
  acqDate: string,
  acqTime: string,
  acqDatetime?: string,
  nowMs = Date.now()
): HotspotThaiTimeInfo {
  const padded = String(acqTime || '0000').padStart(4, '0')
  const utcLabel = `${padded.slice(0, 2)}:${padded.slice(2, 4)} UTC`
  const epochMs = parseHotspotUtcEpoch(acqDate, acqTime, acqDatetime)

  if (epochMs === null) {
    return {
      thaiDateTime: `${acqDate} ${padded}`,
      thaiShort: `${acqDate} ${padded}`,
      utcLabel,
      relativeTh: '',
      epochMs: null,
    }
  }

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(epochMs))

  const getPart = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? ''

  const day = getPart('day')
  const month = getPart('month')
  const yearBe = String(Number(getPart('year')) + 543)
  const hour = getPart('hour') === '24' ? '00' : getPart('hour')
  const minute = getPart('minute')

  const diffMin = Math.max(0, Math.round((nowMs - epochMs) / 60000))
  let relativeTh = ''
  if (diffMin < 60) {
    relativeTh = `~${Math.max(1, diffMin)} นาทีที่แล้ว`
  } else {
    const diffHours = Math.floor(diffMin / 60)
    if (diffHours < 24) {
      relativeTh = `~${diffHours} ชม. ที่แล้ว`
    } else {
      const days = Math.floor(diffHours / 24)
      const remHours = diffHours % 24
      relativeTh =
        remHours > 0 ? `${days} วัน ${remHours} ชม. ที่แล้ว` : `${days} วันก่อน`
    }
  }

  return {
    thaiDateTime: `${day}/${month}/${yearBe} ${hour}:${minute} น.`,
    thaiShort: `${day}/${month} ${hour}:${minute} น.`,
    utcLabel,
    relativeTh,
    epochMs,
  }
}

/** Filter hotspot items by a trailing time window relative to nowMs. */
export function filterHotspotsByWindow<
  T extends { acq_date: string; acq_time: string; acq_datetime?: string },
>(items: T[], timeWindow: HotspotTimeWindow, nowMs = Date.now()): T[] {
  const cfg = HOTSPOT_TIME_WINDOWS.find((w) => w.id === timeWindow)
  if (!cfg || cfg.hours === null) return items
  const cutoff = nowMs - cfg.hours * 3600 * 1000
  return items.filter((item) => {
    const ms = parseHotspotUtcEpoch(
      item.acq_date,
      item.acq_time,
      item.acq_datetime
    )
    return ms !== null && ms >= cutoff
  })
}

export type HotspotConfidenceKey = 'low' | 'nominal' | 'high' | 'unknown'

export interface HotspotFrpInfo {
  key: HotspotFrpLevelKey
  rangeText: string
  shortTh: string
  labelTh: string
  meaningTh: string
  color: string
  badgeBg: string
  badgeText: string
  borderColor: string
  radius: number
}

export interface HotspotConfidenceInfo {
  key: HotspotConfidenceKey
  codeText: string
  shortTh: string
  labelTh: string
  meaningTh: string
  tone: 'warning' | 'info' | 'danger' | 'neutral'
  color: string
  badgeBg: string
  badgeText: string
  borderColor: string
}

export const HOTSPOT_FRP_LEVELS: HotspotFrpInfo[] = [
  {
    key: 'low',
    rangeText: '< 5 MW',
    shortTh: 'ต่ำ',
    labelTh: 'กำลังความร้อนต่ำ',
    meaningTh: 'เผาขนาดเล็ก/สุมไฟ หรือไฟคุกรุ่นใต้เรือนยอดไม้ (อาจปล่อยควันได้)',
    color: '#d97706',
    badgeBg: 'rgba(217, 119, 6, 0.12)',
    badgeText: '#92400e',
    borderColor: 'rgba(217, 119, 6, 0.32)',
    radius: 5.5,
  },
  {
    key: 'moderate',
    rangeText: '5–20 MW',
    shortTh: 'ปานกลาง',
    labelTh: 'กำลังความร้อนปานกลาง',
    meaningTh: 'เผาในที่โล่ง/ตอซังข้าว/แปลงเกษตรขนาดย่อม–กลาง เห็นแนวไฟชัด',
    color: '#ea580c',
    badgeBg: 'rgba(234, 88, 12, 0.12)',
    badgeText: '#9a3412',
    borderColor: 'rgba(234, 88, 12, 0.32)',
    radius: 7,
  },
  {
    key: 'high',
    rangeText: '20–50 MW',
    shortTh: 'สูง',
    labelTh: 'กำลังความร้อนสูง',
    meaningTh: 'ไฟลามวงกว้าง แปลงใหญ่ หรือเชื้อเพลิงหนาแน่น/ไฟทุ่งหญ้า',
    color: '#dc2626',
    badgeBg: 'rgba(220, 38, 38, 0.12)',
    badgeText: '#991b1b',
    borderColor: 'rgba(220, 38, 38, 0.32)',
    radius: 8.5,
  },
  {
    key: 'extreme',
    rangeText: '> 50 MW',
    shortTh: 'รุนแรงมาก',
    labelTh: 'กำลังความร้อนรุนแรงมาก',
    meaningTh: 'ไฟป่า/จุดเผาไหม้รุนแรงมาก เสี่ยงเกิดกลุ่มควัน PM2.5 ลอยไกล',
    color: '#991b1b',
    badgeBg: 'rgba(153, 27, 27, 0.14)',
    badgeText: '#7f1d1d',
    borderColor: 'rgba(153, 27, 27, 0.36)',
    radius: 10,
  },
]

const UNKNOWN_FRP_INFO: HotspotFrpInfo = {
  key: 'unknown',
  rangeText: 'ไม่ระบุ',
  shortTh: 'ไม่ระบุ',
  labelTh: 'ไม่ระบุค่าความร้อน',
  meaningTh: 'ไม่มีค่า FRP จากดาวเทียมในรอบนี้',
  color: '#dc2626',
  badgeBg: 'rgba(100, 116, 139, 0.12)',
  badgeText: '#475569',
  borderColor: 'rgba(100, 116, 139, 0.28)',
  radius: 6.5,
}

export const HOTSPOT_CONFIDENCE_LEVELS: HotspotConfidenceInfo[] = [
  {
    key: 'low',
    codeText: 'l / <30%',
    shortTh: 'ต่ำ',
    labelTh: 'ความเชื่อมั่นต่ำ',
    meaningTh: 'สัญญาณใกล้พื้นหลัง อาจมีเมฆหรือแสงสะท้อนรบกวน ควรตรวจสอบซ้ำ',
    tone: 'warning',
    color: '#b45309',
    badgeBg: 'rgba(217, 119, 6, 0.12)',
    badgeText: '#92400e',
    borderColor: 'rgba(217, 119, 6, 0.32)',
  },
  {
    key: 'nominal',
    codeText: 'n / 30–79%',
    shortTh: 'ปกติ',
    labelTh: 'ความเชื่อมั่นปกติ',
    meaningTh: 'สัญญาณชัดเจนตามเกณฑ์มาตรฐาน พบมากที่สุดของการเผาไหม้ทั่วไป',
    tone: 'info',
    color: '#0369a1',
    badgeBg: 'rgba(2, 132, 199, 0.1)',
    badgeText: '#0369a1',
    borderColor: 'rgba(2, 132, 199, 0.28)',
  },
  {
    key: 'high',
    codeText: 'h / ≥80%',
    shortTh: 'สูง',
    labelTh: 'ความเชื่อมั่นสูง',
    meaningTh: 'ความร้อนต่างจากพื้นหลังชัดเจน มั่นใจสูงมากว่าเป็นจุดไฟจริง',
    tone: 'danger',
    color: '#b91c1c',
    badgeBg: 'rgba(220, 38, 38, 0.11)',
    badgeText: '#991b1b',
    borderColor: 'rgba(220, 38, 38, 0.3)',
  },
]

const UNKNOWN_CONFIDENCE_INFO: HotspotConfidenceInfo = {
  key: 'unknown',
  codeText: '-',
  shortTh: 'ไม่ระบุ',
  labelTh: 'ไม่ระบุความเชื่อมั่น',
  meaningTh: 'ไม่มีข้อมูลคลาสความเชื่อมั่นจากดาวเทียม',
  tone: 'neutral',
  color: '#64748b',
  badgeBg: 'rgba(100, 116, 139, 0.12)',
  badgeText: '#475569',
  borderColor: 'rgba(100, 116, 139, 0.28)',
}

/** Interpret NASA FIRMS Fire Radiative Power (MW) into operational severity tiers. */
export function interpretHotspotFrp(frp: number | null): HotspotFrpInfo {
  if (frp === null || !Number.isFinite(frp)) return UNKNOWN_FRP_INFO
  if (frp < 5) return HOTSPOT_FRP_LEVELS[0]
  if (frp < 20) return HOTSPOT_FRP_LEVELS[1]
  if (frp <= 50) return HOTSPOT_FRP_LEVELS[2]
  return HOTSPOT_FRP_LEVELS[3]
}

/** Interpret VIIRS ('l' | 'n' | 'h') or MODIS (0..100%) confidence class into Thai guidance. */
export function interpretHotspotConfidence(raw: string): HotspotConfidenceInfo {
  const norm = String(raw ?? '').trim().toLowerCase()
  if (!norm) return UNKNOWN_CONFIDENCE_INFO

  if (norm === 'l' || norm === 'low') {
    return { ...HOTSPOT_CONFIDENCE_LEVELS[0], codeText: norm }
  }
  if (norm === 'n' || norm === 'nominal') {
    return { ...HOTSPOT_CONFIDENCE_LEVELS[1], codeText: norm }
  }
  if (norm === 'h' || norm === 'high') {
    return { ...HOTSPOT_CONFIDENCE_LEVELS[2], codeText: norm }
  }

  const num = Number(norm.replace('%', ''))
  if (Number.isFinite(num)) {
    const base =
      num < 30
        ? HOTSPOT_CONFIDENCE_LEVELS[0]
        : num < 80
          ? HOTSPOT_CONFIDENCE_LEVELS[1]
          : HOTSPOT_CONFIDENCE_LEVELS[2]
    return { ...base, codeText: `${Math.round(num)}%` }
  }

  return { ...UNKNOWN_CONFIDENCE_INFO, codeText: raw }
}
