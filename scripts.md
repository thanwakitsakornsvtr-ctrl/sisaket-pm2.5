# Project Scripts & Operations Guide

> อัปเดตล่าสุด: 2026-12-10 | Task Runner หลัก: `npm`, `docker compose`

## 🐳 Docker Compose (รันทั้งระบบแบบ Container)
- **`docker compose up -d --build`** — ทำอะไร: บิลด์และเปิด `frontend` (`http://localhost:5174`), `backend` และ `docker-proxy` แบบ Read-Only | รันเมื่อไหร่: รันระบบจริงและทดสอบ Monitoring 4 เลเยอร์ | ข้อควรระวัง: ตรวจพอร์ต `5174` / `4000` ให้ว่างก่อนรัน
- **`docker compose ps` / `docker compose logs -f`** — ทำอะไร: ตรวจ Health Status และดู Log คอนเทนเนอร์ทั้ง 3 ตัว | รันเมื่อไหร่: ตรวจสอบปัญหาการเชื่อมต่อหรือ Startup
- **`docker compose down`** — ทำอะไร: หยุดและลบคอนเทนเนอร์ (ข้อมูลใน `backend/data/sisaket.sqlite` ยังคงอยู่) | รันเมื่อไหร่: หยุดสแต็ก Docker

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
- **`npm test`** — ทำอะไร: รันชุดทดสอบอัตโนมัติทั้ง `frontend/tests/*.test.ts` และ `backend/tests/*.test.ts` | รันเมื่อไหร่: หลังแก้ไข Logic, Routing, Monitoring Services หรือ Tooltip Utils | ข้อควรระวัง: ใช้ Node.js v24+
- **`node manuals/engine/cli.mjs capture --spec manuals/manual-spec/index.mjs`** — ทำอะไร: จับภาพหน้าจอด้วย Playwright พร้อมตรวจ UI/PDPA และออกรายงาน `manuals/reports/ui-audit-report.md` | รันเมื่อไหร่: เมื่อต้องการอัปเดตภาพประกอบคู่มือ | ข้อควรระวัง: ต้องรันเซิร์ฟเวอร์พอร์ต `5174` และส่ง `--playwright-path` หากไม่ได้ติดตั้ง Playwright ใน root
- **`node manuals/engine/cli.mjs build --spec manuals/manual-spec/index.mjs --preview`** — ทำอะไร: สร้างคู่มือ PDF แบบ Two-Pass แยกบทบาท (`public` / `officer`) พร้อมภาพ Preview | รันเมื่อไหร่: หลังแก้เนื้อหาใน `manuals/manual-spec/content-*.mjs` | ข้อควรระวัง: ต้องมี `pdftotext`, `pdftoppm` และ `gs` ในเครื่อง
- **`bash skills/frontend-architecture/scripts/audit-frontend-boundaries.sh frontend/src`** — ทำอะไร: ตรวจว่าไม่มีการยิง API ตรงใน View/Component | รันเมื่อไหร่: ก่อนปิดงาน Frontend | ข้อควรระวัง: เป้าหมายคือ 0 warnings
- **`bash skills/ux-ui-design/scripts/audit-ui-slop.sh frontend/src`** — ทำอะไร: ตรวจ Dummy Text, `outline: none` และ `prefers-reduced-motion` | รันเมื่อไหร่: หลังแก้ CSS/UI | ข้อควรระวัง: เป้าหมายคือ 0 warnings
- **`bash skills/continuous-documentation/scripts/audit-docs-sync.sh . --strict`** — ทำอะไร: ตรวจความครบถ้วนของเอกสารหลักและ `api-contract/` | รันเมื่อไหร่: ก่อนส่งมอบงาน | ข้อควรระวัง: รันจาก root โปรเจกต์
- **`bash skills/security/scripts/audit-security-hygiene.sh .`** และ **`bash skills/precision-execution/scripts/audit-craft-hygiene.sh .`** — ทำอะไร: ตรวจความปลอดภัยและระเบียบโค้ดทั้งโปรเจกต์ | รันเมื่อไหร่: ก่อนส่งมอบงาน | ข้อควรระวัง: แก้ไขประเด็นที่พบให้ครบถ้วน
