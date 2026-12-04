import fs from 'node:fs'
import { SERVER_ENV } from '../config/env.js'
import { locatePointInSisaket } from '../utils/geo.js'

export interface GroundSensorMeta {
  id: string
  network: 'Air4Thai' | 'DustBoy'
  nameTh: string
  lat: number
  lng: number
  active: boolean
  amphoeCode?: number
  amphoeNameTh?: string
  tambonCode?: number
  tambonNameTh?: string
}

const AIR4THAI_REF: GroundSensorMeta = {
  id: 'air4thai-sisaket-met',
  network: 'Air4Thai',
  nameTh: 'สถานีตรวจวัดคุณภาพอากาศ กรมควบคุมมลพิษ (สถานีอุตุนิยมวิทยาศรีสะเกษ)',
  lat: 15.1194,
  lng: 104.3315,
  active: true,
  amphoeCode: 3301,
  amphoeNameTh: 'เมืองศรีสะเกษ',
  tambonCode: 330101,
  tambonNameTh: 'เมืองเหนือ',
}

let cachedSensors: GroundSensorMeta[] | null = null

export function getSisaketGroundSensors(): GroundSensorMeta[] {
  if (cachedSensors) return cachedSensors
  try {
    const raw = JSON.parse(
      fs.readFileSync(SERVER_ENV.cmuccdc.fallbackPath, 'utf8')
    ) as Array<{
      dustboy_id: string
      dustboy_name_th: string
      dustboy_lat: string
      dustboy_lng: string
      dustboy_status: string
    }>

    const dustBoys: GroundSensorMeta[] = []
    for (const s of raw) {
      const lat = Number(s.dustboy_lat)
      const lng = Number(s.dustboy_lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
      const loc = locatePointInSisaket(lat, lng)
      if (!loc) continue
      dustBoys.push({
        id: `dustboy-${s.dustboy_id}`,
        network: 'DustBoy',
        nameTh: s.dustboy_name_th,
        lat,
        lng,
        active: s.dustboy_status === '1',
        amphoeCode: Number(loc.district.code),
        amphoeNameTh: loc.district.name_th,
        tambonCode: loc.subdistrict ? Number(loc.subdistrict.code) : undefined,
        tambonNameTh: loc.subdistrict?.name_th,
      })
    }
    cachedSensors = [AIR4THAI_REF, ...dustBoys]
  } catch {
    cachedSensors = [AIR4THAI_REF]
  }
  return cachedSensors
}

export function classifyPm25Level(pm25: number): {
  levelKey: 'very-good' | 'good' | 'moderate' | 'sensitive' | 'unhealthy'
  labelTh: string
  color: string
} {
  if (pm25 <= 15.0) {
    return { levelKey: 'very-good', labelTh: 'ดีมาก', color: '#0284c7' }
  }
  if (pm25 <= 25.0) {
    return { levelKey: 'good', labelTh: 'ดี', color: '#059669' }
  }
  if (pm25 <= 37.5) {
    return { levelKey: 'moderate', labelTh: 'ปานกลาง', color: '#d97706' }
  }
  if (pm25 <= 75.0) {
    return { levelKey: 'sensitive', labelTh: 'เริ่มมีผลกระทบ', color: '#ea580c' }
  }
  return { levelKey: 'unhealthy', labelTh: 'มีผลกระทบต่อสุขภาพ', color: '#dc2626' }
}

export function buildPublicGuidance(pm25: number) {
  const { levelKey, labelTh, color } = classifyPm25Level(pm25)

  const groups: Record<
    typeof levelKey,
    Array<{ group: string; action: string; level: 'safe' | 'caution' | 'alert' }>
  > = {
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

  return {
    levelKey,
    labelTh,
    color,
    groups: groups[levelKey],
  }
}

export function buildActivityWindows(
  hourly: Array<{ time: string; pm25: number | null; isForecast: boolean }>
) {
  const buckets = [
    { label: 'เช้ามืด (04:00 - 08:00 น.)', startH: 4, endH: 8 },
    { label: 'ช่วงสาย (09:00 - 12:00 น.)', startH: 9, endH: 12 },
    { label: 'ช่วงบ่าย (13:00 - 16:00 น.)', startH: 13, endH: 16 },
    { label: 'ช่วงค่ำ (17:00 - 22:00 น.)', startH: 17, endH: 22 },
  ]

  return buckets.map((b) => {
    const matched = hourly.filter((p) => {
      if (p.pm25 === null) return false
      const hr = Number(p.time.slice(11, 13))
      return hr >= b.startH && hr <= b.endH
    })
    const avg =
      matched.length > 0
        ? Number(
            (
              matched.reduce((sum, p) => sum + (p.pm25 ?? 0), 0) /
              matched.length
            ).toFixed(1)
          )
        : null

    let advice = 'ยังไม่มีข้อมูลช่วงเวลานี้'
    let status: 'good' | 'moderate' | 'high' = 'good'
    if (avg !== null) {
      if (avg <= 15) {
        advice = 'อากาศถ่ายเทดี เหมาะออกกำลังกายและเปิดหน้าต่างระบายอากาศ'
        status = 'good'
      } else if (avg <= 25) {
        advice = 'คุณภาพอากาศดี ทำกิจกรรมกลางแจ้งได้ตามปกติ'
        status = 'good'
      } else if (avg <= 37.5) {
        advice = 'ฝุ่นสะสมปานกลาง กลุ่มเสี่ยงควรลดเวลาอยู่กลางแจ้ง'
        status = 'moderate'
      } else {
        advice = 'ฝุ่นสูง ควรปิดหน้าต่างและหลีกเลี่ยงกิจกรรมกลางแจ้ง'
        status = 'high'
      }
    }

    return {
      windowLabel: b.label,
      avgCamsPm25: avg,
      status,
      advice,
    }
  })
}
