import type { AqiLevelInfo } from '../../../utils/aqi'
import {
  formatHotspotThaiTime,
  interpretHotspotConfidence,
  interpretHotspotFrp,
} from '../../../utils/hotspot.ts'
import type {
  GroundSensorSite,
  HotspotEvent,
  WindVector,
} from '../../../types/pm25'

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildAmphoeTooltipHtml(params: {
  nameTh: string
  nameEn: string
  code: string
  pmVal: number
  avg24: number
  aqi: AqiLevelInfo
  sensorCount: number
}): string {
  const { nameTh, nameEn, code, pmVal, avg24, aqi, sensorCount } = params
  return `<div style="min-width:190px;font-variant-numeric:tabular-nums;">
    <div style="font-weight:700;font-size:13px;">อ.${escapeHtml(nameTh)}</div>
    <div style="font-size:12px;color:#526277;margin-bottom:4px;">${escapeHtml(nameEn)} (${escapeHtml(code)})</div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <span style="font-size:16px;font-weight:800;color:${aqi.color};">${pmVal.toFixed(1)} µg/m³</span>
      <span style="font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${escapeHtml(aqi.labelTh)}</span>
    </div>
    <div style="font-size:12px;color:#334155;margin-top:3px;">เฉลี่ย 24 ชม.: ${avg24.toFixed(1)} µg/m³</div>
    <div style="font-size:12px;color:${sensorCount > 0 ? '#047857' : '#92400e'};margin-top:3px;font-weight:600;">
      ${sensorCount > 0 ? `เครื่องวัดภาคพื้นดิน: ${sensorCount} จุด` : 'ประมาณการจากดาวเทียม (ไม่มีเครื่องวัด)'}
    </div>
  </div>`
}

export function buildTambonTooltipHtml(params: {
  nameTh: string
  amphoeNameTh: string
  code: string
  pmVal: number
  avg24: number
  aqi: AqiLevelInfo
}): string {
  const { nameTh, amphoeNameTh, code, pmVal, avg24, aqi } = params
  return `<div style="min-width:190px;font-variant-numeric:tabular-nums;">
    <div style="font-weight:700;font-size:13px;">ต.${escapeHtml(nameTh)}</div>
    <div style="font-size:12px;color:#526277;margin-bottom:4px;">อ.${escapeHtml(amphoeNameTh)} • รหัส ${escapeHtml(code)}</div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
      <span style="font-size:16px;font-weight:800;color:${aqi.color};">${pmVal.toFixed(1)} µg/m³</span>
      <span style="font-size:12px;font-weight:700;padding:1px 8px;border-radius:999px;background:${aqi.badgeBg};color:${aqi.badgeText};">${escapeHtml(aqi.labelTh)}</span>
    </div>
    <div style="font-size:12px;color:#334155;margin-top:3px;">เฉลี่ย 24 ชม.: ${avg24.toFixed(1)} µg/m³</div>
    <div style="font-size:11px;color:#526277;margin-top:2px;">ที่มา: ประมาณการจากดาวเทียม GISTDA</div>
  </div>`
}

export function buildSensorTooltipHtml(
  site: GroundSensorSite,
  modeledVal?: number,
  liveInfo?: {
    pm25: number | null
    pm10?: number | null
    aqi?: number | null
    recordedAt?: string | null
    readingSource?: string
  }
): string {
  const isAir4Thai = site.network === 'Air4Thai'
  const hasLivePm25 = liveInfo?.pm25 !== null && liveInfo?.pm25 !== undefined
  return `<div style="min-width:210px;font-variant-numeric:tabular-nums;">
    <div style="font-size:12px;font-weight:800;color:${isAir4Thai ? '#6d28d9' : '#047857'};margin-bottom:2px;">
      ${isAir4Thai ? 'สถานีมาตรฐาน Air4Thai (คพ.)' : `จุดติดตั้ง DustBoy (${escapeHtml(site.id.replace('dustboy-', '#'))})`}
    </div>
    <div style="font-weight:700;font-size:13px;">${escapeHtml(site.nameTh)}</div>
    <div style="font-size:12px;color:#526277;margin-top:2px;">
      ${site.tambonNameTh ? `ต.${escapeHtml(site.tambonNameTh)} ` : ''}${site.amphoeNameTh ? `อ.${escapeHtml(site.amphoeNameTh)}` : ''}
    </div>
    ${
      hasLivePm25
        ? `<div style="font-size:13px;color:#0f172a;font-weight:800;margin-top:4px;">
             PM2.5 วัดจริง: ${liveInfo!.pm25!.toFixed(1)} µg/m³${liveInfo?.aqi != null ? ` • AQI ${liveInfo.aqi}` : ''}
           </div>`
        : ''
    }
    <div style="font-size:12px;color:#334155;margin-top:3px;">
      พิกัด: ${site.lat.toFixed(4)}, ${site.lng.toFixed(4)}
    </div>
    ${
      modeledVal !== undefined
        ? `<div style="font-size:12px;color:#0369a1;font-weight:600;margin-top:3px;">
             ค่าโมเดลดาวเทียมในพื้นที่: ${modeledVal.toFixed(1)} µg/m³
           </div>`
        : ''
    }
  </div>`
}

export function buildWindTooltipHtml(w: WindVector, flowDeg: number): string {
  return `<div style="min-width:175px;font-variant-numeric:tabular-nums;">
    <div style="font-weight:700;font-size:13px;">ลม อ.${escapeHtml(w.amphoe_name_th)}</div>
    <div style="font-size:12px;color:#334155;">ความเร็ว: <strong>${w.wind_speed_10m.toFixed(1)} km/h</strong></div>
    <div style="font-size:12px;color:#334155;">พัดจาก ${w.wind_direction_10m}° → มุ่ง ${flowDeg}°</div>
    ${w.temperature_2m !== null ? `<div style="font-size:12px;color:#526277;">อุณหภูมิ: ${w.temperature_2m}°C</div>` : ''}
  </div>`
}

export function buildHotspotTooltipHtml(h: HotspotEvent): string {
  const frpInfo = interpretHotspotFrp(h.frp)
  const confInfo = interpretHotspotConfidence(h.confidence)
  const timeInfo = formatHotspotThaiTime(h.acq_date, h.acq_time, h.acq_datetime)
  const areaLabel = `${h.tambon_name_th ? `ต.${h.tambon_name_th} ` : ''}${h.amphoe_name_th || 'ไม่ระบุอำเภอ'}`
  const frpText = h.frp !== null ? `${h.frp.toFixed(1)} MW` : 'ไม่ระบุ'
  const confDisplay =
    confInfo.key === 'unknown'
      ? 'ไม่ระบุ'
      : `${confInfo.shortTh} (${confInfo.codeText})`

  return `<div style="min-width:240px;max-width:296px;font-variant-numeric:tabular-nums;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;">
      <span style="font-weight:800;font-size:12px;color:#b91c1c;">จุดความร้อน (Hotspot)</span>
      <span style="font-size:11px;font-weight:700;color:#475569;">${escapeHtml(h.satellite || 'VIIRS')}</span>
    </div>
    <div style="font-weight:700;font-size:13px;">${escapeHtml(areaLabel)}</div>
    <div style="font-size:12px;color:#0f172a;font-weight:600;margin-top:2px;">
      เวลาไทย: ${escapeHtml(timeInfo.thaiDateTime)}${timeInfo.relativeTh ? ` <span style="color:#0369a1;font-weight:700;">(${escapeHtml(timeInfo.relativeTh)})</span>` : ''}
    </div>
    <div style="font-size:11px;color:#526277;margin-bottom:6px;">
      ${escapeHtml(timeInfo.utcLabel)} • พิกัด ${h.lat.toFixed(4)}, ${h.lng.toFixed(4)}
    </div>
    <div style="padding-top:5px;border-top:1px solid #e2e8f0;font-size:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <span style="color:#334155;">กำลังความร้อน: <strong>${escapeHtml(frpText)}</strong></span>
        <span style="font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:${frpInfo.badgeBg};color:${frpInfo.badgeText};">${escapeHtml(frpInfo.shortTh)}</span>
      </div>
      <div style="font-size:11px;color:#526277;margin-top:2px;line-height:1.35;">${escapeHtml(frpInfo.meaningTh)}</div>
    </div>
    <div style="margin-top:5px;padding-top:5px;border-top:1px solid #e2e8f0;font-size:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <span style="color:#334155;">ความเชื่อมั่น: <strong>${escapeHtml(confDisplay)}</strong></span>
        <span style="font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:${confInfo.badgeBg};color:${confInfo.badgeText};">${escapeHtml(confInfo.shortTh)}</span>
      </div>
      <div style="font-size:11px;color:#526277;margin-top:2px;line-height:1.35;">${escapeHtml(confInfo.meaningTh)}</div>
    </div>
    <div style="margin-top:5px;padding-top:4px;border-top:1px dashed #cbd5e1;font-size:10.5px;color:#64748b;">
      Near Real-Time: อาจเป็นเหตุการณ์ที่เกิดแล้ว ~1–4 ชม. ก่อนตรวจพบ
    </div>
  </div>`
}
