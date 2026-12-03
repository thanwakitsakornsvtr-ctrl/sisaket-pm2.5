# API Contract: `admin`

> โมดูลจัดการระบบและบัญชีผู้ใช้ — อ้างอิง `backend/src/routes/admin.routes.ts`  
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

## Error Responses
- `400`: ข้อมูลสร้างผู้ใช้ไม่ครบ / รหัสผ่านสั้นกว่า 6 ตัว / พยายามระงับหรือลบบัญชีตัวเอง
- `401` / `403`: ไม่มี Token หรือไม่ใช่สิทธิ์ `admin`
- `404`: ไม่พบบัญชีผู้ใช้ (`PATCH /users/:id`)
- `409`: `username` ซ้ำในระบบ (`POST /users`)
- `500`: Collector ล้มเหลว (`POST /collect-now`)
