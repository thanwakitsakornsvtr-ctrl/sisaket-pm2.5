# API Contract: `agency`

> โมดูลศูนย์เฝ้าระวังหน่วยงาน (Agency War Room) — อ้างอิง `backend/src/routes/agency.routes.ts`  
> **Authentication:** ทุก Endpoint บังคับ `Authorization: Bearer <token>` และ Role `user` หรือ `admin`

## Module Endpoint Index
| Method | Path | หน้าที่ | Auth / Role |
| --- | --- | --- | --- |
| `GET` | `/api/agency/dashboard` | ข้อมูลล่าสุด ลม 22 อำเภอ จุดความร้อน `groundComparison` (Air4Thai/DustBoy) จำนวน Alert และจำนวนรอบสะสม | `user`, `admin` |
| `GET` | `/api/agency/history?areaCode=&range=` | ประวัติ PM2.5 (`24h`, `7d`, `30d`) และสรุปรายเดือน | `user`, `admin` |
| `GET` | `/api/agency/gistda-hourly?level=&areaCode=&range=` | ประวัติ PM2.5 รายชั่วโมงเฉพาะแหล่ง `gistda` (`province` / `amphoe` / `tambon`, ช่วง `24h` / `48h` / `7d` / `all`) พร้อมสรุปสถิติ | `user`, `admin` |
| `GET` | `/api/agency/gistda-map-hours?range=` | รายการชั่วโมงที่มีข้อมูล GISTDA ในฐานข้อมูลสำหรับไทม์ไลน์แผนที่ (`24h` / `48h` / `7d` / `all`) | `user`, `admin` |
| `GET` | `/api/agency/gistda-map-snapshot?recordedAt=` | ค่า PM2.5 ของ GISTDA ทั้งจังหวัด 22 อำเภอ และ 206 ตำบล ณ ชั่วโมงที่เลือกสำหรับ Overlay แผนที่สี | `user`, `admin` |
| `GET` | `/api/agency/gistda-forecast?level=&areaCode=` | อนุกรมเวลา GISTDA ย้อนหลัง 24 ชม. + พยากรณ์ 3 ชม. จาก SQLite (`pm25_snapshots` + `pm25_forecasts`) | `user`, `admin` |
| `GET` | `/api/agency/hotspots?scope=sisaket\|thailand\|world&page=1&limit=20` | จุดความร้อน NASA FIRMS แบ่งขอบเขต (`sisaket`, `thailand`, `world`) พร้อม Pagination | `user`, `admin` |
| `GET` | `/api/agency/watchlist` | รายการกฎเฝ้าระวังและประวัติแจ้งเตือน 50 รายการล่าสุด | `user`, `admin` |
| `POST` | `/api/agency/watchlist` | สร้างกฎเฝ้าระวังพื้นที่ใหม่ (พร้อมตรวจ Snapshot ล่าสุดทันที) | `user`, `admin` |
| `DELETE` | `/api/agency/watchlist/:id` | ลบกฎเฝ้าระวัง | `user`, `admin` |
| `POST` | `/api/agency/alerts/:id/ack` | บันทึกรับทราบแจ้งเตือน (`acknowledged_by`, `acknowledged_at`) | `user`, `admin` |
| `GET` | `/api/agency/export/csv?level=amphoe\|tambon` | ส่งออกข้อมูล PM2.5 รอบล่าสุดเป็นไฟล์ CSV (UTF-8 BOM) | `user`, `admin` |

## Request & Validation Notes
- `POST /api/agency/watchlist`: `{ areaLevel: 'province' | 'amphoe' | 'tambon', areaCode: string, areaNameTh: string, thresholdPm25?: number, consecutiveHours?: number }`
- **Errors:** `400` (ไม่ระบุพื้นที่), `401` (ไม่ได้ล็อกอิน), `403` (สิทธิ์ไม่ผ่าน)
