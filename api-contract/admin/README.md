# API Contract: `admin`

> โมดูลผู้ดูแลระบบ บำรุงรักษาฐานข้อมูล และ Monitoring 4 ชั้น — อ้างอิง `backend/src/routes/admin.routes.ts`  
> **Authentication:** ทุก Endpoint บังคับ `Authorization: Bearer <token>` และ Role **`admin` เท่านั้น**

## Module Endpoint Index
| Method | Path | หน้าที่ | Auth / Role |
| --- | --- | --- | --- |
| `GET` | `/api/admin/users` | แสดงรายการบัญชีผู้ใช้ทั้งหมดในระบบ | `admin` |
| `POST` | `/api/admin/users` | สร้างบัญชีผู้ใช้ใหม่ (`user` หรือ `admin`) | `admin` |
| `PATCH` | `/api/admin/users/:id` | แก้ไขข้อมูล ระงับ/เปิดใช้งาน หรือรีเซ็ตรหัสผ่าน | `admin` |
| `DELETE` | `/api/admin/users/:id` | ลบบัญชีผู้ใช้ (ห้ามลบบัญชีตัวเองที่กำลังล็อกอิน) | `admin` |
| `GET` | `/api/admin/status` | รายงานจำนวนแถวใน SQLite และประวัติ Collector 10 รอบล่าสุด | `admin` |
| `POST` | `/api/admin/collect-now` | สั่งรันตัวเก็บข้อมูล PM2.5 + ลม + Hotspot ทันที | `admin` |
| `GET` | `/api/admin/monitoring/overview` | สรุปสถานะสุขภาพระบบ 4 ชั้น (`infrastructure`, `containers`, `application`, `dependencies`) | `admin` |
| `GET` | `/api/admin/monitoring/infrastructure` | เมทริกซ์ระดับเซิร์ฟเวอร์/Container: CPU, RAM (OS/cgroup + Node Heap), Disk, Network I/O | `admin` |
| `GET` | `/api/admin/monitoring/containers` | สถานะ Docker Containers (`running`, `exited`, `restartCount`, `health`, CPU/RAM) ผ่าน Docker Socket Proxy | `admin` |
| `GET` | `/api/admin/monitoring/application` | เมทริกซ์ HTTP (`2xx/4xx/5xx`, `errorRatePct`, `avg/p50/p95/p99`, Route summary, Event Loop Lag, ประวัติรายช่วง) | `admin` |
| `GET` | `/api/admin/monitoring/dependencies?refresh=0\|1` | สุขภาพ SQLite (ขนาด DB/WAL, Latency, Freshness) + ตรวจบริการภายนอก (API Status, DNS ms, SSL Cert Days Left) | `admin` |
| `POST` | `/api/admin/maintenance/wal-checkpoint` | สั่ง `PRAGMA wal_checkpoint(TRUNCATE)` เพื่อบีบอัด WAL กลับเข้าไฟล์ฐานข้อมูลหลัก | `admin` |
| `POST` | `/api/admin/maintenance/prune` | ล้างข้อมูลเก่าเกินกำหนด (เช่น `app_metrics_snapshots`, `collector_runs` หรือ Snapshot เก่าตาม `retentionDays`) | `admin` |
| `POST` | `/api/admin/maintenance/integrity-check` | รัน `PRAGMA integrity_check` บน SQLite และรายงานผล | `admin` |

## Shared Monitoring Schemas
- **Health Level (`MonitorHealthStatus`):** `'healthy' | 'warning' | 'critical' | 'unavailable'`
- **Dependencies Security Rule:** URL ของบริการภายนอกทุกตัวมาจาก allowlist ใน `SERVER_ENV` เท่านั้น (ป้องกัน SSRF) และต้อง Mask query params ที่มี API Key (`NASA_FIRMS_MAP_KEY`, `CMUCCDC_API_KEY`) เสมอ

## Endpoint Specifications (Monitoring & Maintenance)
- `GET /api/admin/monitoring/dependencies?refresh=1`: ใช้ Cooldown `15 วินาที` ระหว่างการ Force-Probe ปลายทางภายนอก หากยังไม่ครบ Cooldown จะคืนค่าจาก Cache พร้อม `cooldownRemainingSec`
- `POST /api/admin/maintenance/prune`: Request JSON `{ "retentionDays": 30 }` (ค่าต่ำสุด `7` วัน, สูงสุด `365` วัน) → Response `{ "ok": true, "retentionDays": 30, "deleted": { "metricsRows": number, "collectorRuns": number, "alertLogs": number } }`
- `POST /api/admin/maintenance/wal-checkpoint`: Response `{ "ok": true, "busy": number, "logFrames": number, "checkpointedFrames": number, "dbBytes": number, "walBytes": number }`
- `POST /api/admin/maintenance/integrity-check`: Response `{ "ok": boolean, "result": string, "durationMs": number }`

## Error Responses
- `400`: ข้อมูลสร้างผู้ใช้ไม่ครบ / รหัสผ่านสั้นกว่า 6 ตัว / `retentionDays` นอกช่วง `7..365` / พยายามระงับหรือลบบัญชีตัวเอง
- `401` / `403`: ไม่มี Token หรือไม่ใช่สิทธิ์ `admin`
- `404`: ไม่พบบัญชีผู้ใช้ (`PATCH /users/:id`)
- `409`: `username` ซ้ำในระบบ (`POST /users`)
- `500`: Collector หรือ Maintenance task ล้มเหลว
