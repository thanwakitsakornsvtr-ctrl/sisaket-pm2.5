# Project Map (แผนที่โครงสร้างโปรเจกต์)

> อัปเดตล่าสุด: 2026-12-10

## ภาพรวมโฟลเดอร์หลัก
- `package.json` (Root Wrapper) — ตัวกลางสั่งรัน/บิลด์/ทดสอบข้าม `frontend/` และ `backend/`
- `frontend/` — แอปพลิเคชัน React 19 + TypeScript + Vite 6 + Leaflet (`src/`, `public/`, `tests/`, `vite.config.ts`)
- `backend/` — API Server Express + TypeScript + `node:sqlite` (`src/`, `data/sisaket.sqlite`)
- `api-contract/` — สัญญา API กลางแยกตามโมดูล (`auth`, `public`, `agency`, `admin`)
- `manuals/` — ชุดเครื่องมือสร้างคู่มือการใช้งาน PDF อัตโนมัติ (`manual-config.md`, `engine/`, `manual-spec/`, `captures/`, `reports/ui-audit-report.md` และไฟล์ PDF คู่มือแยกตามบทบาท `public` / `officer`)
- `skills/` — มาตรฐานวิศวกรรมและสคริปต์ตรวจคุณภาพอัตโนมัติ

## แผนที่โมดูลและไฟล์สำคัญ
| Path | หน้าที่ | เชื่อมโยงกับ |
| --- | --- | --- |
| `frontend/vite.config.ts` | ตั้งค่า Vite, Proxy `/api/*`, และอ่าน `.env` จาก Root | `.env` |
| `frontend/src/theme/tokens.css` | Semantic Design Tokens (Light/Dark, 8pt Grid, Motion, Reduced Motion) | `frontend/src/index.css` |
| `frontend/src/services/client.ts` | HTTP Wrapper กลาง (Timeout, AbortSignal, `AppError`, 401 Handler) | `frontend/src/services/*` |
| `frontend/src/services/public/publicRepository.ts` | API Repository สำหรับประชาชนทั่วไป (`public`) | `api-contract/public/README.md` |
| `frontend/src/services/agency/agencyRepository.ts` | API Repository สำหรับ Auth & เจ้าหน้าที่หน่วยงาน (`user` only สำหรับ `/api/agency/*`) | `api-contract/agency/README.md` |
| `frontend/src/services/admin/adminRepository.ts` | API Repository สำหรับผู้ดูแลระบบ (`admin`: Users, 4-Layer Monitoring, DB Maintenance) | `api-contract/admin/README.md` |
| `frontend/src/guards/RequireRole.tsx` | Route & Role Guard แสดงสถานะ `403 Restricted` | `frontend/src/App.tsx` |
| `frontend/src/utils/urlState.ts` | จัดการ Hash Routing, Role Default Workspace & Strict Route Isolation | `frontend/src/App.tsx` |
| `frontend/src/components/BrandMark.tsx` | โลโก้ Vector SVG ประจำระบบ PM2.5 ศรีสะเกษ | `frontend/src/components/Navbar.tsx` |
| `frontend/public/manifest.webmanifest` | Web App Manifest (`SSK PM2.5`) และไอคอน Add to Home Screen (`favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`) | `frontend/index.html` |
| `frontend/src/components/ui/` | Reusable UI Primitives (`StatusBadge`, `PageState`, `SlideOverDrawer`, `ConfirmDialog`, `ErrorBoundary`) | `frontend/src/pages/` |
| `frontend/src/components/ManualViewer.tsx` | คอมโพเนนต์แสดงสรุปขั้นตอนและฝัง PDF คู่มือประจำบทบาท | `frontend/src/pages/PublicManualPage.tsx`, `frontend/src/pages/OfficerManualPage.tsx` |
| `frontend/public/manuals/` | ไฟล์ PDF คู่มือแยกบทบาท (`manual-public.pdf`, `manual-officer.pdf`) | `manuals/` |
| `frontend/src/components/methodology/` | คอมโพเนนต์แผนผัง Data Pipeline (`AodModelDiagram`, `SensorCoverageDrawer`) | `frontend/src/pages/MethodologyPage.tsx` |
| `frontend/src/components/agency/GistdaHourlyLineChart.tsx` | กราฟเส้น PM2.5 รายชั่วโมงเฉพาะข้อมูล GISTDA (Interactive Crosshair + Keyboard Nav) | `frontend/src/pages/GistdaHistoryPage.tsx` |
| `frontend/src/pages/GistdaHistoryPage.tsx` | หน้าประวัติ PM2.5 รายชั่วโมงจาก GISTDA สำหรับบทบาทเจ้าหน้าที่ (`user`) | `frontend/src/services/agency/agencyRepository.ts` |
| `frontend/src/components/admin/` | UI มอนิเตอร์ระบบ 4 เลเยอร์ (`AdminMonitoringPanel`), บำรุงรักษา DB (`AdminMaintenancePanel`) และ `formatters` | `frontend/src/pages/AdminPage.tsx` |
| `frontend/src/features/map/` | Hooks & Sub-components ของแผนที่ GIS & ย้อนหลัง (`useLeafletMap`, `useMapLayers`, `useGistdaMapHistory`, `mapTooltips`, `MapControlHud`, `MapDetailDrawer`, `MapLegend`, `GistdaTimeScrubberDock`) | `frontend/src/pages/MapPage.tsx` |
| `frontend/tests/` & `backend/tests/` | ชุดทดสอบอัตโนมัติ Frontend & Backend (`node --test` / `tsx --test`) | `package.json` |
| `backend/src/config/env.ts` | โหลด `.env` จาก Root และชี้ไฟล์ `backend/data/`, `DOCKER_PROXY_URL`, `SERVER_HOST` | `.env` |
| `backend/src/services/monitoring/` | บริการมอนิเตอร์ 4 เลเยอร์ (`infraMonitorService`, `dockerMonitorService`, `appTelemetryService`, `dependencyMonitorService`, `overviewService`) | `backend/src/routes/admin.routes.ts` |
| `backend/src/services/groundReadingService.ts` | ดึงค่าสด Air4Thai (112t ผ่าน Let's Encrypt Gen-Y CA) และ DustBoy CMUCCDC | `backend/certs/letsencrypt-gen-y.pem` |
| `backend/src/services/gistdaForecastService.ts` | ดึงและบันทึกพยากรณ์ 3 ชม. + ย้อนหลัง 24 ชม. ของ GISTDA ลง SQLite (`pm25_forecasts`, `pm25_snapshots`) | `backend/data/sisaket.sqlite` |
| `backend/src/routes/` | Express Routers (`auth`, `public`, `agency` [user only], `admin` [admin only]) | `api-contract/` |
| `backend/src/db/` | SQLite Schema & Seed Script (`pm25_snapshots`, `app_metrics_snapshots`, `ground_readings`, ฯลฯ) | `backend/data/sisaket.sqlite` |
| `docker-compose.yml` & `*/Dockerfile` | Containerization (`frontend` พอร์ต `5174`, `backend`, Read-only `docker-proxy`) | `frontend/nginx.conf` |
