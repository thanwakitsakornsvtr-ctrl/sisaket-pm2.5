# API Contract: `public`

> โมดูลสำหรับประชาชนทั่วไป (Public Citizen Portal) — อ้างอิง `backend/src/routes/public.routes.ts`

## Module Endpoint Index
| Method | Path | หน้าที่ | Auth / Role |
| --- | --- | --- | --- |
| `GET` | `/api/public/overview` | ดึงภาพรวม PM2.5 ทั้งจังหวัด คำแนะนำ 5 กลุ่ม และแนวโน้ม/พยากรณ์รายชั่วโมง GISTDA จาก SQLite | Public |
| `GET` | `/api/public/area/:code` | ดึงข้อมูลเฉพาะรหัสอำเภอ (4 หลัก) หรือตำบล (6 หลัก) | Public |
| `GET` | `/api/public/locate?lat=&lng=` | ระบุพื้นที่ศรีสะเกษจากพิกัด GPS (Point-in-Polygon) | Public |
| `GET` | `/api/public/search?q=` | ค้นหาตำบล อำเภอ จุดเซนเซอร์ หรือ POI (โรงเรียน/รพ.สต./หมู่บ้าน) | Public |
| `GET` | `/api/public/map-summary` | ดึงระดับ PM2.5 ล่าสุดทั้ง 22 อำเภอและตำแหน่งจุดตรวจวัดสาธารณะ (ไม่รวมข้อมูลหน่วยงาน) | Public |
| `GET` | `/api/public/methodology` | ดึงข้อมูล Data Pipeline สาธารณะ (GISTDA + Air4Thai 112t สด + DustBoy + Open-Meteo CAMS/ลม + คำแนะนำ 5 กลุ่ม) | Public |

## Shared Response Schema (`PublicAreaPayload`)
- `areaCode`, `level` (`province` | `amphoe` | `tambon`), `nameTh`, `parentCode`, `parentNameTh`
- `pm25`, `pm25Avg24h`, `recordedAt`
- `guidance`: `{ levelKey, labelTh, color, groups: [{ group, action, level }] }`
- `hasGroundSensor`, `groundSensorCount`, `groundSensors`, `trustNote`, `avgWindSpeedKmh`, `windDirectionDeg`, `temperatureC`, `forecast`

## Map Summary Schema (`PublicMapSummaryPayload`)
- `recordedAt`: ISO timestamp ล่าสุด
- `amphoes`: `[{ areaCode, nameTh, pm25, pm25Avg24h, levelKey, labelTh, color }]`
- `groundSensors`: `GroundSensorSite[]`

## Error Responses
- `400`: พิกัด `lat`/`lng` ไม่ถูกต้อง (`/locate`)
- `404`: ไม่พบรหัสพื้นที่ที่ระบุ (`/area/:code`)
- `503`: ยังไม่มีข้อมูล PM2.5 ในฐานข้อมูล (`/overview`)
