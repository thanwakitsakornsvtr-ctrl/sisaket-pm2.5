# Sisaket PM2.5 Monitor & Simulator (GISTDA + GeoJSON)

เว็บแอปพลิเคชันสำหรับติดตามและจำลองสถานการณ์ค่าฝุ่นละออง **PM2.5 เฉพาะพื้นที่จังหวัดศรีสะเกษ** (1 จังหวัด, 22 อำเภอ, 206 ตำบล) พัฒนาด้วย **React + Vite + TypeScript + Leaflet**

## ฟีเจอร์หลัก

- **ข้อมูล PM2.5 จริงจาก GISTDA REST API** (ไม่ต้องใช้ `api_key`) พร้อม Fallback Snapshot อัตโนมัติกรณีเครือข่ายออฟไลน์
- **ตัวกรองพื้นที่ 3 ระดับ:** จังหวัด (ศรีสะเกษ) → อำเภอ (22) → ตำบล (206) พร้อมค้นหาชื่อพื้นที่
- **หน้ารายการการ์ด (`#/cards`):**
  - การ์ดสรุปภาพรวมจังหวัดศรีสะเกษ (ค่าล่าสุด, เฉลี่ย 24 ชม., อำเภอ/ตำบลที่ค่าฝุ่นสูงสุด-ต่ำสุด)
  - สลับดูระดับอำเภอ / ระดับตำบล กรองตามเกณฑ์คุณภาพอากาศ 5 ระดับ และเรียงลำดับค่า
- **หน้าแผนที่ GeoJSON (`#/map`):**
  - แสดงผลขอบเขตจังหวัดศรีสะเกษซ้อนบนแผนที่ OpenStreetMap แบบเต็มหน้าจอ
  - **แบ่งขอบเขตตามระดับการ Zoom อัตโนมัติ:** `Zoom < 10` แสดงขอบเขต 22 อำเภอ, `Zoom >= 10` สลับเป็นขอบเขต 206 ตำบล พร้อมเส้นขอบอำเภอซ้อนทับ
  - แถบ Legend เกณฑ์ PM2.5 แนวนอนด้านล่าง และแผงรายละเอียดพื้นที่ด้านขวา
- **หน้าตรวจสอบโครงสร้าง JSON & API (`#/json`):**
  - แสดง URL จริงที่ระบบเรียกไปยัง GISTDA API ตามพื้นที่ที่เลือก พร้อมปุ่มคัดลอก URL / `curl` / JSON และทดสอบยิง API สด
- **โหมดจำลองสถานการณ์ (Simulation):** ทดลองปรับค่าชดเชยเพื่อทดสอบการเปลี่ยนสีและการแจ้งเตือนบนแผนที่และการ์ด

## โครงสร้างโปรเจกต์

```text
sisaket-pm25-sim/
├── public/
│   ├── data/gistda-sisaket-snapshot.json    # Fallback snapshot สำหรับศรีสะเกษ
│   └── geojson/
│       ├── sisaket-province.geojson         # ขอบเขต จ.ศรีสะเกษ
│       ├── sisaket-districts.geojson        # ขอบเขต 22 อำเภอ
│       └── sisaket-subdistricts.geojson     # ขอบเขต 206 ตำบล
├── src/
│   ├── config/env.ts                        # ตัวจัดการค่า Environment จาก .env
│   ├── components/
│   │   ├── LocationFilterBar.tsx
│   │   └── Navbar.tsx
│   ├── pages/
│   │   ├── CardListPage.tsx
│   │   ├── MapPage.tsx
│   │   └── JsonInspectorPage.tsx
│   ├── services/gistdaService.ts
│   ├── types/pm25.ts
│   └── utils/aqi.ts
├── .env.example
└── vite.config.ts
```

## การติดตั้งและรันโปรเจกต์

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. สร้างไฟล์ .env จากตัวอย่าง
cp .env.example .env

# 3. รันโหมดพัฒนา (Dev Server)
npm run dev

# 4. Build สำหรับ Production
npm run build
```

## ตัวแปรสภาพแวดล้อม (`.env`)

ดูรายละเอียดทั้งหมดได้ใน [`.env.example`](./.env.example):

| ตัวแปร | คำอธิบาย |
|---|---|
| `VITE_PROVINCE_CODE` | รหัสจังหวัดเป้าหมาย (`33` = ศรีสะเกษ) |
| `VITE_GISTDA_API_BASE_URL` | URL หลักของ GISTDA REST API (`https://pm25.gistda.or.th/rest`) |
| `VITE_GISTDA_PROXY_PATH` | Path สำหรับ Vite Dev Proxy (`/api/gistda`) |
| `VITE_MAP_TAMBON_ZOOM_THRESHOLD` | ระดับ Zoom ที่สลับจากขอบเขตอำเภอเป็นตำบล (ค่าเริ่มต้น `10`) |
| `VITE_ALLOWED_HOSTS` | Hostname ที่อนุญาตสำหรับ Dev Server / Tunnel (คั่นด้วย `,`) |

## แหล่งข้อมูลอ้างอิง

- ข้อมูล PM2.5: [ระบบติดตาม PM2.5 — GISTDA](https://pm25.gistda.or.th/)
- ขอบเขตการปกครอง GeoJSON: [GeoThai/boundaries](https://github.com/GeoThai/boundaries)
- แผนที่ฐาน: [OpenStreetMap](https://www.openstreetmap.org/)
# sisaket-pm2.5
