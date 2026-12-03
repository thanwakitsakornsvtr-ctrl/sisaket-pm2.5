# API Contract: `auth`

> โมดูลจัดการการยืนยันตัวตน (JWT Authentication) — อ้างอิง `backend/src/routes/auth.routes.ts`

## Module Endpoint Index
| Method | Path | หน้าที่ | Auth / Role |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | เข้าสู่ระบบและรับ JWT Token | Public |
| `GET` | `/api/auth/me` | ตรวจสอบและดึงข้อมูลผู้ใช้จาก Token ปัจจุบัน | Bearer (`user`, `admin`) |

## Endpoints

### 1. `POST /api/auth/login`
- **Request Body:** `{ "username": string, "password": string }`
- **Response `200`:**
  ```json
  {
    "token": "<jwt>",
    "user": { "id": 1, "username": "admin", "role": "admin", "fullName": "ผู้ดูแลระบบ", "organization": "จ.ศรีสะเกษ" }
  }
  ```
- **Errors:** `400` (ข้อมูลไม่ครบ), `401` (รหัสผ่านผิด), `403` (บัญชีถูกระงับ `is_active !== 1`)

### 2. `GET /api/auth/me`
- **Headers:** `Authorization: Bearer <token>`
- **Response `200`:** `{ "user": AuthUser }`
- **Errors:** `401` (Token ไม่ถูกต้องหรือหมดอายุ)
