import type { AqiLevelKey } from '../types/pm25'

export interface AqiLevelInfo {
  key: AqiLevelKey
  labelTh: string
  labelEn: string
  rangeText: string
  color: string
  fillColor: string
  badgeBg: string
  badgeText: string
  borderColor: string
  adviceTh: string
}

// Thailand PCD / GISTDA PM2.5 5-level air quality index
export const AQI_LEVELS: AqiLevelInfo[] = [
  {
    key: 'very-good',
    labelTh: 'ดีมาก',
    labelEn: 'Very Good',
    rangeText: '0 - 15.0',
    color: '#0369a1',
    fillColor: '#38bdf8',
    badgeBg: 'rgba(2, 132, 199, 0.1)',
    badgeText: '#0369a1',
    borderColor: 'rgba(2, 132, 199, 0.28)',
    adviceTh: 'คุณภาพอากาศดีมาก เหมาะสำหรับกิจกรรมกลางแจ้งทุกประเภท',
  },
  {
    key: 'good',
    labelTh: 'ดี',
    labelEn: 'Good',
    rangeText: '15.1 - 25.0',
    color: '#047857',
    fillColor: '#34d399',
    badgeBg: 'rgba(5, 150, 105, 0.1)',
    badgeText: '#047857',
    borderColor: 'rgba(5, 150, 105, 0.28)',
    adviceTh: 'คุณภาพอากาศดี สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ',
  },
  {
    key: 'moderate',
    labelTh: 'ปานกลาง',
    labelEn: 'Moderate',
    rangeText: '25.1 - 37.5',
    color: '#92400e',
    fillColor: '#facc15',
    badgeBg: 'rgba(217, 119, 6, 0.12)',
    badgeText: '#92400e',
    borderColor: 'rgba(217, 119, 6, 0.3)',
    adviceTh: 'กลุ่มเสี่ยงควรลดระยะเวลาทำกิจกรรมกลางแจ้งที่ใช้แรงมาก',
  },
  {
    key: 'sensitive',
    labelTh: 'เริ่มมีผลกระทบ',
    labelEn: 'Unhealthy (Sensitive)',
    rangeText: '37.6 - 75.0',
    color: '#c2410c',
    fillColor: '#fb923c',
    badgeBg: 'rgba(234, 88, 12, 0.11)',
    badgeText: '#9a3412',
    borderColor: 'rgba(234, 88, 12, 0.3)',
    adviceTh: 'ควรสวมหน้ากากป้องกัน PM2.5 และลดเวลาอยู่กลางแจ้ง',
  },
  {
    key: 'unhealthy',
    labelTh: 'มีผลกระทบต่อสุขภาพ',
    labelEn: 'Unhealthy',
    rangeText: '> 75.0',
    color: '#b91c1c',
    fillColor: '#f87171',
    badgeBg: 'rgba(220, 38, 38, 0.11)',
    badgeText: '#991b1b',
    borderColor: 'rgba(220, 38, 38, 0.3)',
    adviceTh: 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ปิดประตูหน้าต่างและสวมหน้ากาก N95',
  },
]

export function getAqiLevel(pm25: number): AqiLevelInfo {
  if (pm25 <= 15.0) return AQI_LEVELS[0]
  if (pm25 <= 25.0) return AQI_LEVELS[1]
  if (pm25 <= 37.5) return AQI_LEVELS[2]
  if (pm25 <= 75.0) return AQI_LEVELS[3]
  return AQI_LEVELS[4]
}
