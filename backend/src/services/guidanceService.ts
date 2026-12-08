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
  id: 'air4thai-112t',
  network: 'Air4Thai',
  nameTh: 'สถานีตรวจวัดคุณภาพอากาศ กรมควบคุมมลพิษ (สถานีอุตุนิยมวิทยาศรีสะเกษ 112t)',
  lat: 15.087087,
  lng: 104.326787,
  active: true,
  amphoeCode: 3301,
  amphoeNameTh: 'เมืองศรีสะเกษ',
  tambonCode: 330106,
  tambonNameTh: 'หนองครก',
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

export function buildPublicGuidance(
  pm25: number,
  options?: { hour?: number; windSpeedKmh?: number | null }
) {
  const { levelKey, labelTh, color } = classifyPm25Level(pm25)
  const hour = options?.hour ?? getBangkokHour()
  const { slot, labelTh: timeSlotLabel } = resolveGuidanceTimeSlot(hour)
  const calmWindNote =
    options?.windSpeedKmh !== null &&
    options?.windSpeedKmh !== undefined &&
    options.windSpeedKmh < 6 &&
    (levelKey === 'moderate' || levelKey === 'sensitive' || levelKey === 'unhealthy')
      ? ' (ลมค่อนข้างนิ่ง ฝุ่นระบายช้า)'
      : ''

  const slotText = <T extends Record<GuidanceTimeSlot, string>>(map: T) => map[slot]

  const groups: Record<
    typeof levelKey,
    Array<{ group: string; action: string; level: 'safe' | 'caution' | 'alert' }>
  > = {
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
        action: `${slotText({
          morning: 'ออกกำลังกายยามเช้าได้ แต่หากเริ่มแสบคอให้ลดความหนักลง',
          afternoon: 'ทำกิจกรรมกลางแจ้งได้ แต่หากเริ่มแสบคอให้ลดความหนักลง',
          evening: 'ออกกำลังกายช่วงเย็นได้ แต่ควรลดความหนักหากเริ่มแสบคอ',
          night: 'ปิดประตูหน้าต่างก่อนนอนหากอยู่ใกล้ถนนหรือพื้นที่โล่ง',
        })}${calmWindNote}`,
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
      {
        group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร',
        action:
          slot === 'night'
            ? 'สวมหน้ากากอนามัยหรือ N95 หากต้องทำงานนอกอาคารต่อเนื่อง'
            : 'สวมหน้ากากอนามัยหรือ N95 หากทำงานต่อเนื่องหลายชั่วโมง',
        level: 'caution',
      },
    ],
    sensitive: [
      {
        group: 'ประชาชนทั่วไป',
        action: `${slotText({
          morning: 'ลดกิจกรรมกลางแจ้งช่วงเช้า สวมหน้ากาก N95 เมื่อเดินทางออกนอกอาคาร',
          afternoon: 'ลดกิจกรรมกลางแจ้งที่ใช้แรงมาก สวมหน้ากาก N95 เมื่ออยู่นอกอาคาร',
          evening: 'งดออกกำลังกายหนักกลางแจ้งช่วงเย็น สวมหน้ากาก N95 เมื่ออยู่นอกอาคาร',
          night: 'ปิดประตูหน้าต่างให้มิดชิด และเปิดเครื่องฟอกอากาศในห้องนอนถ้ามี',
        })}${calmWindNote}`,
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
      {
        group: 'ผู้ทำงานกลางแจ้ง / เกษตรกร',
        action: 'สวมหน้ากาก N95 ตลอดเวลาทำงาน และพักในที่ร่มเป็นระยะ',
        level: 'alert',
      },
    ],
    unhealthy: [
      {
        group: 'ประชาชนทั่วไป',
        action: `${slot === 'night' ? 'ปิดประตูหน้าต่างให้มิดชิดตลอดคืน เปิดเครื่องฟอกอากาศในห้องนอน' : 'หลีกเลี่ยงกิจกรรมกลางแจ้ง ปิดประตูหน้าต่างให้มิดชิด'}${calmWindNote}`,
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
    levelKey,
    labelTh,
    color,
    timeSlot: slot,
    timeSlotLabel,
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
