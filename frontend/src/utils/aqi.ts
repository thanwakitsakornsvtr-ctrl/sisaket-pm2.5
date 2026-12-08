import type { AqiLevelKey, PublicGroupAdvice } from '../types/pm25'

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

const CITIZEN_GUIDANCE_BY_LEVEL: Record<AqiLevelKey, PublicGroupAdvice[]> = {
  'very-good': [
    { group: 'ประชาชนทั่วไป', action: 'ทำกิจกรรมและออกกำลังกายกลางแจ้งได้ตามปกติ', level: 'safe' },
    { group: 'เด็กเล็ก', action: 'เล่นและทำกิจกรรมกลางแจ้งได้เต็มที่', level: 'safe' },
    { group: 'ผู้สูงอายุ', action: 'เดินออกกำลังกายและรับอากาศบริสุทธิ์ได้ตามปกติ', level: 'safe' },
    { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'ทำกิจวัตรได้ปกติ พกยาประจำตัวตามคำแนะนำแพทย์', level: 'safe' },
    { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'ทำงานกลางแจ้งได้ปกติ ไม่จำเป็นต้องสวมหน้ากากกันฝุ่น', level: 'safe' },
  ],
  good: [
    { group: 'ประชาชนทั่วไป', action: 'ทำกิจกรรมกลางแจ้งได้ปกติ เปิดหน้าต่างระบายอากาศได้', level: 'safe' },
    { group: 'เด็กเล็ก', action: 'ทำกิจกรรมกลางแจ้งได้ แต่สังเกตอาการไอหากมีลมแรง', level: 'safe' },
    { group: 'ผู้สูงอายุ', action: 'ออกกำลังกายเบาๆ กลางแจ้งได้ปกติ', level: 'safe' },
    { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'ทำกิจกรรมได้ปกติ หลีกเลี่ยงจุดที่เห็นควันเผาไหม้โดยตรง', level: 'safe' },
    { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'ทำงานได้ปกติ ดื่มน้ำให้เพียงพอ', level: 'safe' },
  ],
  moderate: [
    { group: 'ประชาชนทั่วไป', action: 'ออกกำลังกายกลางแจ้งได้ แต่หากเริ่มแสบคอให้ลดความหนักลง', level: 'caution' },
    { group: 'เด็กเล็ก', action: 'ลดระยะเวลาวิ่งเล่นกลางแจ้งช่วงเช้าตรู่ที่ฝุ่นสะสม', level: 'caution' },
    { group: 'ผู้สูงอายุ', action: 'ควรออกกำลังกายในร่มหรือเลือกช่วงบ่ายที่ลมระบายดี', level: 'caution' },
    { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'ลดเวลาอยู่กลางแจ้ง และสวมหน้ากากป้องกัน PM2.5 เมื่อออกนอกบ้าน', level: 'caution' },
    { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'สวมหน้ากากอนามัยหรือ N95 หากทำงานต่อเนื่องหลายชั่วโมง', level: 'caution' },
  ],
  sensitive: [
    { group: 'ประชาชนทั่วไป', action: 'ลดกิจกรรมกลางแจ้งที่ใช้แรงมาก สวมหน้ากาก N95 เมื่ออยู่นอกอาคาร', level: 'caution' },
    { group: 'เด็กเล็ก', action: 'งดกิจกรรมกลางแจ้งหรือเข้าแถวกลางแจ้ง เปลี่ยนมาทำในอาคาร', level: 'alert' },
    { group: 'ผู้สูงอายุ', action: 'พักผ่อนในอาคาร ปิดประตูหน้าต่างช่วงฝุ่นสูง', level: 'alert' },
    { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'งดออกนอกบ้านโดยไม่จำเป็น เตรียมยาพ่น/ยาฉุกเฉินให้พร้อม', level: 'alert' },
    { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'สวมหน้ากาก N95 ตลอดเวลาทำงาน และพักในที่ร่มเป็นระยะ', level: 'alert' },
  ],
  unhealthy: [
    { group: 'ประชาชนทั่วไป', action: 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ปิดประตูหน้าต่างให้มิดชิด', level: 'alert' },
    { group: 'เด็กเล็ก', action: 'ให้อยู่ในอาคารที่มีอากาศสะอาด งดกิจกรรมกลางแจ้งทุกชนิด', level: 'alert' },
    { group: 'ผู้สูงอายุ', action: 'งดออกจากบ้านเด็ดขาด หากหายใจลำบากให้พบแพทย์ทันที', level: 'alert' },
    { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'อยู่ในห้องปิดที่กรองอากาศได้ เฝ้าระวังอาการแน่นหน้าอก/หอบเหนื่อย', level: 'alert' },
    { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'หยุดพักงานกลางแจ้งที่เสี่ยงสูง หรือสวม N95 ที่แนบสนิทตลอดเวลา', level: 'alert' },
  ],
}

export function buildCitizenGuidance(pm25: number): {
  level: AqiLevelInfo
  groups: PublicGroupAdvice[]
} {
  const level = getAqiLevel(pm25)
  return {
    level,
    groups: CITIZEN_GUIDANCE_BY_LEVEL[level.key],
  }
}
