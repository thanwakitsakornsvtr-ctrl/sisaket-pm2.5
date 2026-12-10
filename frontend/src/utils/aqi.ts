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

const DENSITY_STOPS: Array<{ val: number; rgb: [number, number, number] }> = [
  { val: 0, rgb: [56, 189, 248] },   // 0 µg/m³ - sky blue
  { val: 15, rgb: [52, 211, 153] },  // 15 - emerald
  { val: 25, rgb: [250, 204, 21] },  // 25 - amber yellow
  { val: 37.5, rgb: [251, 146, 60] },// 37.5 - warm orange (matches reference overlay)
  { val: 60, rgb: [239, 68, 68] },   // 60 - red
  { val: 90, rgb: [153, 27, 27] },   // 90+ - deep crimson
]

/** Continuous RGB interpolation for smooth PM2.5 density map overlays. */
export function getContinuousPm25Color(pm25: number): string {
  const clamped = Math.max(0, Number.isFinite(pm25) ? pm25 : 0)
  for (let i = 0; i < DENSITY_STOPS.length - 1; i++) {
    const a = DENSITY_STOPS[i]
    const b = DENSITY_STOPS[i + 1]
    if (clamped <= b.val) {
      const t = (clamped - a.val) / (b.val - a.val || 1)
      const r = Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t)
      const g = Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t)
      const bl = Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t)
      return `rgb(${r}, ${g}, ${bl})`
    }
  }
  const last = DENSITY_STOPS[DENSITY_STOPS.length - 1].rgb
  return `rgb(${last[0]}, ${last[1]}, ${last[2]})`
}

export type GuidanceTimeSlot = 'morning' | 'afternoon' | 'evening' | 'night'

export function getBangkokHour(date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const hr = Number(parts.find((p) => p.type === 'hour')?.value ?? '12')
  return Number.isFinite(hr) ? hr % 24 : 12
}

export function resolveGuidanceTimeSlot(hour: number): {
  slot: GuidanceTimeSlot
  labelTh: string
} {
  if (hour >= 5 && hour < 11) return { slot: 'morning', labelTh: 'ช่วงเช้า' }
  if (hour >= 11 && hour < 16) return { slot: 'afternoon', labelTh: 'ช่วงกลางวัน–บ่าย' }
  if (hour >= 16 && hour < 20) return { slot: 'evening', labelTh: 'ช่วงเย็น' }
  return { slot: 'night', labelTh: 'ช่วงค่ำ–กลางคืน' }
}

export function buildCitizenGuidance(
  pm25: number,
  options?: { hour?: number }
): {
  level: AqiLevelInfo
  timeSlot: GuidanceTimeSlot
  timeSlotLabel: string
  groups: PublicGroupAdvice[]
} {
  const level = getAqiLevel(pm25)
  const hour = options?.hour ?? getBangkokHour()
  const { slot, labelTh: timeSlotLabel } = resolveGuidanceTimeSlot(hour)
  const slotText = (map: Record<GuidanceTimeSlot, string>) => map[slot]

  const byLevel: Record<AqiLevelKey, PublicGroupAdvice[]> = {
    'very-good': [
      {
        group: 'ประชาชนทั่วไป',
        action: slotText({
          morning: 'ทำกิจกรรมและออกกำลังกายกลางแจ้งยามเช้าได้ตามปกติ',
          afternoon: 'ทำกิจกรรมกลางแจ้งได้ตามปกติ อากาศปลอดโปร่ง',
          evening: 'เดินเล่นหรือออกกำลังกายกลางแจ้งช่วงเย็นได้ตามปกติ',
          night: 'อากาศดี เปิดระบายอากาศก่อนเข้านอนได้ตามปกติ',
        }),
        level: 'safe',
      },
      {
        group: 'เด็กเล็ก',
        action: slotText({
          morning: 'ไปโรงเรียนและทำกิจกรรมกลางแจ้งได้เต็มที่',
          afternoon: 'เล่นและทำกิจกรรมกลางแจ้งได้เต็มที่',
          evening: 'วิ่งเล่นกลางแจ้งช่วงเย็นได้เต็มที่',
          night: 'พักผ่อนในบ้านได้สบาย อากาศถ่ายเทดี',
        }),
        level: 'safe',
      },
      {
        group: 'ผู้สูงอายุ',
        action: slotText({
          morning: 'เดินออกกำลังกายรับอากาศบริสุทธิ์ยามเช้าได้ตามปกติ',
          afternoon: 'ทำกิจกรรมและพักผ่อนรับลมได้ตามปกติ',
          evening: 'เดินออกกำลังกายเบาๆ ช่วงเย็นได้ตามปกติ',
          night: 'พักผ่อนได้ตามปกติ อากาศช่วงค่ำสะอาด',
        }),
        level: 'safe',
      },
      { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'ทำกิจวัตรได้ปกติ พกยาประจำตัวตามคำแนะนำแพทย์', level: 'safe' },
      {
        group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร',
        action:
          slot === 'night'
            ? 'ทำงานกะกลางคืนได้ปกติ ไม่จำเป็นต้องสวมหน้ากากกันฝุ่น'
            : 'ทำงานกลางแจ้งได้ปกติ ไม่จำเป็นต้องสวมหน้ากากกันฝุ่น',
        level: 'safe',
      },
    ],
    good: [
      {
        group: 'ประชาชนทั่วไป',
        action: slotText({
          morning: 'ทำกิจกรรมกลางแจ้งยามเช้าได้ปกติ เปิดหน้าต่างระบายอากาศได้',
          afternoon: 'ทำกิจกรรมกลางแจ้งได้ปกติ ดื่มน้ำให้เพียงพอ',
          evening: 'ออกกำลังกายหรือเดินเล่นช่วงเย็นได้ปกติ',
          night: 'เปิดระบายอากาศช่วงค่ำได้ตามปกติ',
        }),
        level: 'safe',
      },
      {
        group: 'เด็กเล็ก',
        action:
          slot === 'night'
            ? 'พักผ่อนในบ้านได้ปกติ หากมีลมแรงควรปิดหน้าต่างกันฝุ่นละออง'
            : 'ทำกิจกรรมกลางแจ้งได้ แต่สังเกตอาการไอหากมีลมแรง',
        level: 'safe',
      },
      {
        group: 'ผู้สูงอายุ',
        action:
          slot === 'night'
            ? 'พักผ่อนในบ้านได้ปกติ อากาศอยู่ในเกณฑ์ดี'
            : 'ออกกำลังกายเบาๆ กลางแจ้งได้ปกติ',
        level: 'safe',
      },
      { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'ทำกิจวัตรได้ปกติ หลีกเลี่ยงจุดที่เห็นควันเผาไหม้โดยตรง', level: 'safe' },
      {
        group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร',
        action:
          slot === 'night'
            ? 'ปฏิบัติงานได้ปกติ หลีกเลี่ยงบริเวณที่มีควันไฟ'
            : 'ทำงานกลางแจ้งได้ปกติ ดื่มน้ำให้เพียงพอ',
        level: 'safe',
      },
    ],
    moderate: [
      {
        group: 'ประชาชนทั่วไป',
        action: slotText({
          morning: 'ออกกำลังกายยามเช้าได้ แต่หากเริ่มแสบคอให้ลดความหนักลง',
          afternoon: 'ทำกิจกรรมกลางแจ้งได้ แต่หากเริ่มแสบคอให้ลดความหนักลง',
          evening: 'ออกกำลังกายช่วงเย็นได้ แต่ควรลดความหนักหากเริ่มแสบคอ',
          night: 'ปิดประตูหน้าต่างก่อนนอนหากอยู่ใกล้ถนนหรือพื้นที่โล่ง',
        }),
        level: 'caution',
      },
      {
        group: 'เด็กเล็ก',
        action: slotText({
          morning: 'ลดระยะเวลาวิ่งเล่นกลางแจ้งช่วงเช้าตรู่ที่ฝุ่นสะสม',
          afternoon: 'เล่นกลางแจ้งได้สั้นๆ ในจุดที่มีร่มเงา และพักดื่มน้ำบ่อยขึ้น',
          evening: 'ลดเวลาวิ่งเล่นกลางแจ้งช่วงเย็น และล้างหน้า-มือหลังกลับเข้าบ้าน',
          night: 'ปิดประตูหน้าต่างห้องนอนให้เรียบร้อย หากเปิดแอร์ควรล้างแผ่นกรองสม่ำเสมอ',
        }),
        level: 'caution',
      },
      {
        group: 'ผู้สูงอายุ',
        action: slotText({
          morning: 'ออกกำลังกายเบาๆ ในร่มก่อน และรอช่วงสายที่ลมระบายดี',
          afternoon: 'ช่วงบ่ายลมระบายดีขึ้น ออกเดินเบาๆ ได้แต่อย่าหักโหม',
          evening: 'เลือกเดินออกกำลังกายในร่มหรือสวนที่โปร่ง หลีกเลี่ยงริมถนนใหญ่',
          night: 'พักผ่อนภายในบ้าน หลีกเลี่ยงการออกรับลมกลางคืนหากมีอาการระคายคอ',
        }),
        level: 'caution',
      },
      {
        group: 'ผู้ป่วยหอบหืด / โรคหัวใจ',
        action:
          slot === 'night'
            ? 'พักผ่อนในห้องที่ปิดมิดชิด เตรียมยาพ่นประจำตัวไว้ใกล้ตัวก่อนนอน'
            : 'ลดเวลาอยู่กลางแจ้ง และสวมหน้ากากป้องกัน PM2.5 เมื่อออกนอกบ้าน',
        level: 'caution',
      },
      { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'สวมหน้ากากอนามัยหรือ N95 หากทำงานต่อเนื่องหลายชั่วโมง', level: 'caution' },
    ],
    sensitive: [
      {
        group: 'ประชาชนทั่วไป',
        action: slotText({
          morning: 'ลดกิจกรรมกลางแจ้งช่วงเช้า สวมหน้ากาก N95 เมื่อเดินทางออกนอกอาคาร',
          afternoon: 'ลดกิจกรรมกลางแจ้งที่ใช้แรงมาก สวมหน้ากาก N95 เมื่ออยู่นอกอาคาร',
          evening: 'งดออกกำลังกายหนักกลางแจ้งช่วงเย็น สวมหน้ากาก N95 เมื่ออยู่นอกอาคาร',
          night: 'ปิดประตูหน้าต่างให้มิดชิด และเปิดเครื่องฟอกอากาศในห้องนอนถ้ามี',
        }),
        level: 'caution',
      },
      {
        group: 'เด็กเล็ก',
        action: slotText({
          morning: 'งดเข้าแถวหรือทำกิจกรรมกลางแจ้งช่วงเช้า เปลี่ยนมาทำในอาคาร',
          afternoon: 'งดกิจกรรมพลศึกษาหรือเล่นกลางแจ้ง เปลี่ยนมาทำในอาคาร',
          evening: 'งดวิ่งเล่นกลางแจ้งช่วงเย็น และปิดประตูหน้าต่างก่อนค่ำ',
          night: 'ให้อยู่ภายในบ้าน ปิดประตูหน้าต่างและเปิดเครื่องฟอกอากาศช่วงกลางคืน',
        }),
        level: 'alert',
      },
      {
        group: 'ผู้สูงอายุ',
        action: slotText({
          morning: 'พักผ่อนในอาคาร ปิดประตูหน้าต่างช่วงเช้าที่ฝุ่นสูง',
          afternoon: 'พักผ่อนในอาคาร หลีกเลี่ยงการออกนอกบ้านช่วงฝุ่นสูง',
          evening: 'งดเดินนอกบ้านช่วงเย็น ปิดประตูหน้าต่างก่อนค่ำ',
          night: 'พักผ่อนในห้องที่ปิดมิดชิด หากมีอาการไอหรือคัดจมูกให้สังเกตอาการใกล้ชิด',
        }),
        level: 'alert',
      },
      {
        group: 'ผู้ป่วยหอบหืด / โรคหัวใจ',
        action:
          slot === 'night'
            ? 'อยู่ในห้องปิดที่อากาศสะอาดตลอดคืน เตรียมยาพ่น/ยาฉุกเฉินไว้ใกล้มือ'
            : 'งดออกนอกบ้านโดยไม่จำเป็น เตรียมยาพ่น/ยาฉุกเฉินให้พร้อม',
        level: 'alert',
      },
      { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'สวมหน้ากาก N95 ตลอดเวลาทำงาน และพักในที่ร่มเป็นระยะ', level: 'alert' },
    ],
    unhealthy: [
      {
        group: 'ประชาชนทั่วไป',
        action:
          slot === 'night'
            ? 'ปิดประตูหน้าต่างให้มิดชิดตลอดคืน เปิดเครื่องฟอกอากาศในห้องนอน'
            : 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ปิดประตูหน้าต่างให้มิดชิด',
        level: 'alert',
      },
      {
        group: 'เด็กเล็ก',
        action:
          slot === 'night'
            ? 'ให้อยู่ในห้องปิดที่มีอากาศสะอาดตลอดคืน งดออกนอกบ้าน'
            : 'ให้อยู่ในอาคารที่มีอากาศสะอาด งดกิจกรรมกลางแจ้งทุกชนิด',
        level: 'alert',
      },
      {
        group: 'ผู้สูงอายุ',
        action:
          slot === 'night'
            ? 'พักผ่อนในห้องปิดมิดชิด ห้ามออกนอกบ้านช่วงกลางคืน หากหายใจลำบากให้พบแพทย์ทันที'
            : 'งดออกจากบ้านเด็ดขาด หากหายใจลำบากให้พบแพทย์ทันที',
        level: 'alert',
      },
      { group: 'ผู้ป่วยหอบหืด / โรคหัวใจ', action: 'อยู่ในห้องปิดที่กรองอากาศได้ เฝ้าระวังอาการแน่นหน้าอก/หอบเหนื่อย', level: 'alert' },
      { group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร', action: 'หยุดพักงานกลางแจ้งที่เสี่ยงสูง หรือสวม N95 ที่แนบสนิทตลอดเวลา', level: 'alert' },
    ],
  }

  return {
    level,
    timeSlot: slot,
    timeSlotLabel,
    groups: byLevel[level.key],
  }
}
