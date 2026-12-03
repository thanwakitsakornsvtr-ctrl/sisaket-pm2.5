import type { AqiLevelKey, SimulationConfig } from '../types/pm25'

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

export const AQI_LEVELS: AqiLevelInfo[] = [
  {
    key: 'very-good',
    labelTh: 'ดีมาก',
    labelEn: 'Very Good',
    rangeText: '0 - 15.0',
    color: '#0284c7',
    fillColor: '#38bdf8',
    badgeBg: '#e0f2fe',
    badgeText: '#0369a1',
    borderColor: '#7dd3fc',
    adviceTh: 'คุณภาพอากาศดีมาก เหมาะสำหรับกิจกรรมกลางแจ้งทุกประเภท',
  },
  {
    key: 'good',
    labelTh: 'ดี',
    labelEn: 'Good',
    rangeText: '15.1 - 25.0',
    color: '#059669',
    fillColor: '#34d399',
    badgeBg: '#d1fae5',
    badgeText: '#047857',
    borderColor: '#6ee7b7',
    adviceTh: 'คุณภาพอากาศดี สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ',
  },
  {
    key: 'moderate',
    labelTh: 'ปานกลาง',
    labelEn: 'Moderate',
    rangeText: '25.1 - 37.5',
    color: '#d97706',
    fillColor: '#facc15',
    badgeBg: '#fef9c3',
    badgeText: '#a16207',
    borderColor: '#fde047',
    adviceTh: 'กลุ่มเสี่ยงควรลดระยะเวลาทำกิจกรรมกลางแจ้งที่ใช้แรงมาก',
  },
  {
    key: 'sensitive',
    labelTh: 'เริ่มมีผลกระทบ',
    labelEn: 'Unhealthy (Sensitive)',
    rangeText: '37.6 - 75.0',
    color: '#ea580c',
    fillColor: '#fb923c',
    badgeBg: '#ffedd5',
    badgeText: '#c2410c',
    borderColor: '#fdba74',
    adviceTh: 'ควรสวมหน้ากากป้องกัน PM2.5 และลดเวลาอยู่กลางแจ้ง',
  },
  {
    key: 'unhealthy',
    labelTh: 'มีผลกระทบต่อสุขภาพ',
    labelEn: 'Unhealthy',
    rangeText: '> 75.0',
    color: '#dc2626',
    fillColor: '#f87171',
    badgeBg: '#fee2e2',
    badgeText: '#b91c1c',
    borderColor: '#fca5a5',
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

export function applySimulation(
  rawPm25: number,
  sim: SimulationConfig
): number {
  if (!sim.enabled) return rawPm25
  const val = rawPm25 * sim.multiplier + sim.offset
  return Math.max(0, Number(val.toFixed(2)))
}

export const SIMULATION_PRESETS: SimulationConfig[] = [
  {
    enabled: false,
    offset: 0,
    multiplier: 1,
    scenarioLabel: 'ค่าจริง GISTDA',
  },
  {
    enabled: true,
    offset: 15,
    multiplier: 1.1,
    scenarioLabel: 'จำลองฝุ่นปานกลาง (+15)',
  },
  {
    enabled: true,
    offset: 32,
    multiplier: 1.35,
    scenarioLabel: 'จำลองจุดความร้อน (+32)',
  },
  {
    enabled: true,
    offset: 60,
    multiplier: 1.5,
    scenarioLabel: 'จำลองวิกฤตหมอกควัน (+60)',
  },
]
