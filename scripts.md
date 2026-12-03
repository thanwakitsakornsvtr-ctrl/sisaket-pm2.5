# Project Scripts & Operations Guide

> อัปเดตล่าสุด: 2026-12-03 | Task Runner หลัก: `npm`

## 🟢 Development (พัฒนาระบบ)
- **`npm run install:all`** — ทำอะไร: ติดตั้ง dependencies ทั้ง `frontend/` และ `backend/` | รันเมื่อไหร่: ติดตั้งครั้งแรกหรือหลังเพิ่มแพ็กเกจ | ข้อควรระวัง: ใช้ Node.js v24+
- **`npm run dev`** (`npm run dev:frontend`) — ทำอะไร: รัน Vite Dev Server ใน `frontend/` พร้อม Proxy ไปยัง Backend | รันเมื่อไหร่: ระหว่างพัฒนา UI/Frontend | ข้อควรระวัง: ควรรัน `npm run dev:backend` ควบคู่กัน
- **`npm run dev:backend`** (`npm run dev:server`) — ทำอะไร: รัน Backend API Server ใน `backend/` ด้วย `tsx watch` | รันเมื่อไหร่: ระหว่างพัฒนาหรือทดสอบระบบครบวงจร | ข้อควรระวัง: ตรวจสอบไฟล์ `.env` ก่อนเริ่ม

## 🔵 Production & Build (บิลด์และรันจริง)
- **`npm run build`** — ทำอะไร: ตรวจ TypeScript (`tsc -b`) และสร้าง Production Bundle ใน `frontend/dist/` | รันเมื่อไหร่: ก่อน Deploy หรือตรวจหลังแก้โค้ด Frontend | ข้อควรระวัง: แยก Chunk ตาม Route อัตโนมัติ
- **`npm run build:all`** — ทำอะไร: บิลด์ทั้ง `frontend/` และ TypeScript check ฝั่ง `backend/` | รันเมื่อไหร่: ก่อนปิดงานทุกครั้ง | ข้อควรระวัง: ไม่สร้างไฟล์ DB
- **`npm run preview`** — ทำอะไร: พรีวิวไฟล์ที่บิลด์แล้วใน `frontend/dist/` | รันเมื่อไหร่: ตรวจสอบ Production build บนเครื่อง | ข้อควรระวัง: ใช้ Proxy Config จาก `frontend/vite.config.ts`

## 🔴 Database & Migrations (ฐานข้อมูล)
- **`npm run seed`** — ทำอะไร: สร้างตาราง SQLite (`backend/data/sisaket.sqlite`), Seed บัญชีเริ่มต้น (`admin`/`officer`), และเก็บข้อมูลรอบแรก | รันเมื่อไหร่: ตั้งค่าโปรเจกต์ครั้งแรก | ข้อควรระวัง: อ่านรหัสผ่านเริ่มต้นจาก `.env`
- **`npm run collect`** — ทำอะไร: สั่งเก็บข้อมูล PM2.5, ลม และจุดความร้อนลง SQLite 1 รอบ | รันเมื่อไหร่: ต้องการอัปเดตข้อมูลฐานข้อมูลด้วยตนเอง | ข้อควรระวัง: ต้องเชื่อมต่ออินเทอร์เน็ตได้

## 🟠 DevOps & QA Testing (ทดสอบและตรวจสอบ)
- **`npm test`** — ทำอะไร: รันชุดทดสอบอัตโนมัติใน `frontend/tests/*.test.ts` ด้วย `node --test` | รันเมื่อไหร่: หลังแก้ไข Logic, Routing, API Client หรือ Tooltip Utils | ข้อควรระวัง: ใช้ Node.js v24+
- **`bash skills/frontend-architecture/scripts/audit-frontend-boundaries.sh frontend/src`** — ทำอะไร: ตรวจว่าไม่มีการยิง API ตรงใน View/Component | รันเมื่อไหร่: ก่อนปิดงาน Frontend | ข้อควรระวัง: เป้าหมายคือ 0 warnings
- **`bash skills/ux-ui-design/scripts/audit-ui-slop.sh frontend/src`** — ทำอะไร: ตรวจ Dummy Text, `outline: none` และ `prefers-reduced-motion` | รันเมื่อไหร่: หลังแก้ CSS/UI | ข้อควรระวัง: เป้าหมายคือ 0 warnings
- **`bash skills/continuous-documentation/scripts/audit-docs-sync.sh . --strict`** — ทำอะไร: ตรวจความครบถ้วนของเอกสารหลักและ `api-contract/` | รันเมื่อไหร่: ก่อนส่งมอบงาน | ข้อควรระวัง: รันจาก root โปรเจกต์
