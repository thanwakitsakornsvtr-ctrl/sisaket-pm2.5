# API Contract Directory (`api-contract/`)

> อัปเดตล่าสุด: 2026-12-10

เอกสารชุดนี้คือ **Single Source of Truth** ของสัญญา API ระหว่าง Backend (`backend/src/routes/`) และ Frontend (`frontend/src/services/`)

## สารบัญโมดูล (Module Directory)
| โมดูล | เอกสารสัญญา | Role ที่เข้าถึงได้ | จำนวน Endpoints | สถานะ |
| --- | --- | --- | --- | --- |
| `auth` | [api-contract/auth/README.md](./auth/README.md) | Public (Login) / Authenticated (`me`) | 2 | Active |
| `public` | [api-contract/public/README.md](./public/README.md) | Public (ไม่ต้อง Login) | 4 | Active |
| `agency` | [api-contract/agency/README.md](./agency/README.md) | `user` เท่านั้น | 12 | Active |
| `admin` | [api-contract/admin/README.md](./admin/README.md) | `admin` เท่านั้น | 14 | Active |

## Global Conventions
- **Base URL:** `/api` (Proxy ผ่าน Vite ใน Dev ไปยัง `VITE_BACKEND_PROXY_TARGET` ค่าเริ่มต้น `http://127.0.0.1:4000`)
- **Health Endpoint:** `GET /api/health`
- **Authentication Header:** `Authorization: Bearer <jwt_token>` สำหรับ Endpoint ที่ต้องยืนยันตัวตน
- **Standard Error Schema:** `{ "error": "<ข้อความภาษาไทยหรือรายละเอียด>" }`
- **Client Normalization (`src/services/client.ts`):** HTTP `401` → `UNAUTHORIZED` (ล้าง Token + เปิด Login), `403` → `FORBIDDEN`, `404` → `NOT_FOUND`, `409` → `CONFLICT`, `400/422` → `VALIDATION`, `5xx` → `SERVER_ERROR`

## Changelog
- `2026-12-10` (Admin & Docker): แยกสิทธิ์ `/api/agency/*` เฉพาะ `user` เท่านั้น และเพิ่ม 4-Layer Monitoring (`overview`, `infrastructure`, `containers`, `application`, `dependencies`) กับ Maintenance (`wal-checkpoint`, `prune`, `integrity-check`) ในโมดูล `admin`
- `2026-12-10`: เพิ่ม `GET /api/agency/gistda-hourly`, `GET /api/agency/gistda-map-hours`, `GET /api/agency/gistda-map-snapshot` และ `GET /api/agency/gistda-forecast` (GISTDA 24h + พยากรณ์ 3 ชม. จาก SQLite)
- `2026-12-03`: จัดทำ `api-contract/` แยกครบทั้ง 4 โมดูล (`auth`, `public`, `agency`, `admin`) ซิงค์ตรงกับ `server/src/routes/*.ts`
