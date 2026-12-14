# Sisaket PM2.5 Monitor — Public Portal, Agency War Room & Full-Stack GIS

ระบบติดตาม สอบทาน และเฝ้าระวังคุณภาพอากาศ **PM2.5 เฉพาะจังหวัดศรีสะเกษ** (1 จังหวัด, 22 อำเภอ, 206 ตำบล) แบบ Full-Stack พัฒนาด้วย **React + Vite + TypeScript + Leaflet** และ **Node.js + Express + SQLite (`node:sqlite`)**

## สถาปัตยกรรมและบทบาทผู้ใช้งาน (RBAC)

1. **ประชาชนทั่วไป (`public` — ไม่ต้อง Login):**
   - **Location-First:** ค้นหาตำแหน่งจาก **GPS ปัจจุบัน** (Point-in-Polygon), ค้นหาชื่อตำบล/อำเภอ/โรงเรียน/รพ.สต./หมู่บ้าน และปักหมุดพื้นที่ประจำ (**บ้าน / ที่ทำงาน**)
   - **Actionable Guidance:** คำแนะนำการปฏิบัติตัวแยก 5 กลุ่มคน (ประชาชนทั่วไป, เด็กเล็ก, ผู้สูงอายุ, ผู้ป่วยทางเดินหายใจ, ผู้ทำงานกลางแจ้ง)
   - **วางแผน 24–48 ชม.:** ช่วงเวลาที่เหมาะสมต่อการทำกิจกรรม + แนวโน้มรายชั่วโมง + คำอธิบายความน่าเชื่อถือของแหล่งข้อมูล
2. **เจ้าหน้าที่หน่วยงาน (`user` — Login ด้วยบัญชีที่สร้างโดยแอดมิน):**
   - เข้าถึงหน้าปฏิบัติการครบทุกมุมมอง (**ภาพรวม**, **แผนที่ GeoJSON 22 อำเภอ / 206 ตำบล + ทิศทางลม + จุดความร้อน + ย้อนหลัง GISTDA**, **กราฟรายชม. GISTDA**, **ที่มาและความน่าเชื่อถือ**)
   - **ศูนย์ปฏิบัติการ (Agency War Room):** ระบบ Watchlist / Alert รายตำบล, กราฟแนวโน้มจาก SQLite, และ **Export CSV / พิมพ์ PDF**
   - *แยกบทบาทเด็ดขาด:* ไม่เข้าถึงเครื่องมือดูแลระบบและฐานข้อมูลของ Admin
3. **ผู้ดูแลระบบ (`admin` — เน้นการบำรุงรักษาและมอนิเตอร์ระบบ):**
   - *แยกบทบาทเด็ดขาด:* ไม่โหลดและไม่เข้าถึงหน้าทำงานของเจ้าหน้าที่ (Overview/Map/Agency/GISTDA History) โดยมีลิงก์เชื่อมต่อไปยังหน้าสำหรับประชาชน (`/#/public`) และสลับกลับเข้าพื้นที่แอดมินได้
   - **System Monitoring 4 เลเยอร์:** (1) Infrastructure (CPU, RAM, Disk, Network), (2) Containers (สถานะ Docker, Restarts, CPU/RAM ผ่าน Read-only Socket Proxy), (3) Application (Status 2xx/4xx/5xx, Avg/P50/P95/P99 Latency, Error Rate, Event Loop Lag), (4) Database & External Dependencies (SQLite WAL Health, DNS Lookup, SSL Certificate Expiry, สถานะ API ภายนอก)
   - **Database Maintenance & Governance:** สั่งเก็บข้อมูลทันที, WAL Checkpoint (`TRUNCATE`), SQLite Integrity Check, Prune ประวัติเก่า, จัดการบัญชีผู้ใช้, และเครื่องมือตรวจสอบ JSON/API

## แหล่งข้อมูลที่ใช้

- **GISTDA (ระบบเช็คฝุ่น):** ค่าประมาณการจากดาวเทียม Himawari (AOD) + อุตุนิยมวิทยา รายจังหวัด/อำเภอ/ตำบล
- **CMUCCDC DustBoy & Air4Thai:** พิกัดจุดติดตั้งเซนเซอร์จริงในศรีสะเกษ (คัดกรองเชิงพื้นที่ Point-in-Polygon พบ 18 จุด DustBoy + 1 สถานีมาตรฐาน Air4Thai ครอบคลุม 16/22 อำเภอ)
- **Open-Meteo Air Quality & Weather:** แบบจำลอง Copernicus CAMS สำหรับสอบทานข้ามโมเดล + ทิศทาง/ความเร็วลม 22 อำเภอ
- **NASA FIRMS (เตรียมพร้อมรองรับ `NASA_FIRMS_MAP_KEY`):** ข้อมูลจุดความร้อน (Hotspots)

## โครงสร้างโปรเจกต์
- `frontend/` — Frontend (React 19 + Vite 6 + TypeScript + Leaflet) + `Dockerfile` & `nginx.conf`
- `backend/` — Backend API, 4-Layer Monitoring & SQLite Collector (Node.js + Express + `node:sqlite`) + `Dockerfile`
- `docker-compose.yml` — Orchestration (`frontend` พอร์ต `5174`, `backend` พอร์ต `4000`, `docker-proxy` แบบ Read-Only บนเครือข่ายภายใน)
- Root `package.json` — ตัวกลางสำหรับติดตั้ง รัน ทดสอบ และบิลด์ทั้งระบบ

## การติดตั้งและรันโปรเจกต์

### วิธีที่ 1: รันด้วย Docker Compose (แนะนำสำหรับ Production / Monitoring เต็มรูปแบบ)

```bash
# 1. สร้างไฟล์ .env และ seed ฐานข้อมูลรอบแรก (หากยังไม่มี backend/data/sisaket.sqlite)
cp .env.example .env

# 2. บิลด์และเปิดระบบทั้งหมด (Frontend: http://localhost:5174)
docker compose up -d --build

# 3. ตรวจสอบสถานะคอนเทนเนอร์ทั้ง 3 ตัว
docker compose ps
```

### วิธีที่ 2: รันแบบ Development (แยก Terminal)

```bash
# 1. ติดตั้ง dependencies ทั้ง Frontend และ Backend
npm run install:all

# 2. สร้างไฟล์ .env จากตัวอย่างและตั้งรหัสผ่าน/คีย์
cp .env.example .env

# 3. สร้างฐานข้อมูล SQLite, Seed บัญชีเริ่มต้น (admin & officer) และเก็บข้อมูลรอบแรก
npm run seed

# 4. รัน Backend และ Frontend (แยก 2 Terminal)
npm run dev:backend
npm run dev:frontend
```

## Build และตรวจสอบคุณภาพทั้งระบบ

```bash
npm test
npm run build:all
```

## เอกสารสถาปัตยกรรมและสัญญา API
- โครงสร้างไฟล์และโมดูล: [project-map.md](./project-map.md)
- สถาปัตยกรรมระบบและ Role Isolation: [architecture.md](./architecture.md)
- คู่มือคำสั่งทั้งหมด: [scripts.md](./scripts.md)
- สัญญา API แยกตามโมดูล: [api-contract/README.md](./api-contract/README.md)
- คู่มือการใช้งานระบบ (PDF แยกบทบาท `public` / `officer`): [manuals/README.md](./manuals/README.md) | รายงานตรวจ UI/PDPA: [manuals/reports/ui-audit-report.md](./manuals/reports/ui-audit-report.md)
