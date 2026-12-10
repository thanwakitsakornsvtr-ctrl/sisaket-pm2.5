# System Architecture (พิมพ์เขียวสถาปัตยกรรมระบบ)

> อัปเดตล่าสุด: 2026-12-10

## 1. ภาพรวมสถาปัตยกรรม & Tech Stack ของโปรเจกต์
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite 6 + Leaflet 1.9.4 + Vanilla CSS Tokens — ออกแบบตามหลัก **Role-Isolated Client, Decoupled State & View, Centralized API Repository และ Dual Visual Profiles (`Profile B` สำหรับประชาชน / `Profile A` สำหรับเจ้าหน้าที่และผู้ดูแลระบบ)**
- **Backend (`backend/`):** Node.js + Express + TypeScript แยกเป็นโมดูล `auth`, `public`, `agency`, `admin`
- **Deployment (`docker-compose.yml`):** 3 คอนเทนเนอร์ (`frontend` Nginx Unprivileged พอร์ต `5174:8080`, `backend` Express API พอร์ต `4000`, `docker-proxy` Read-Only Socket Proxy บน `monitor-net` ภายใน)
- **Database / Storage (`backend/data/sisaket.sqlite`):** SQLite (`node:sqlite`) เก็บ Snapshot PM2.5, พยากรณ์ GISTDA 3 ชม. (`pm25_forecasts`), Wind Vectors, NASA FIRMS Hotspots, Watchlist Rules, Alert Logs, POI Cache, `app_metrics_snapshots` (เก็บประวัติ Application Metrics 7 วัน) และ Users

## 2. Domain Modules & Boundaries (Strict Role Isolation)
- **Public Citizen Domain (`public`):** เข้าถึงได้โดยไม่ต้อง Login; ส่งคำแนะนำสุขภาพตามกลุ่มเสี่ยง, พยากรณ์ 24–48 ชม., ค้นหา/ระบุตำแหน่ง GPS ในจังหวัดศรีสะเกษ และเปิดดูแผนผังที่มาข้อมูล Data Pipeline (`/#/methodology` ผ่าน `GET /api/public/methodology`) ใช้ `publicRepository` เท่านั้น
- **Agency Operational Domain (`user` only):** เข้าถึง `OverviewPage`, `MapPage` (แผนที่เชิงพื้นที่หลายแหล่งข้อมูลพร้อมโหมดย้อนหลังรายชั่วโมง GISTDA & Time-Lapse), `AgencyToolsPage`, `GistdaHistoryPage` และ `MethodologyPage` (โหมด Workspace) ผ่าน `/api/agency/*` (`requireRole('user')`) และ Lazy Chunks แยกจาก Admin
- **Admin Maintenance & Monitoring Domain (`admin` only):** แยกส่วนออกจากงานเจ้าหน้าที่อย่างสมบูรณ์ เข้าถึงเฉพาะ `AdminPage` (`monitoring` 4 เลเยอร์ / `maintenance` / `users`), `JsonInspectorPage` (`/#/json`) และสลับไปยังหน้าประชาชน (`/#/public`) ได้ โดยไม่โหลด API/หน้าปฏิบัติการของเจ้าหน้าที่

## 3. Authentication, Authorization & Data Flow
1. **Authentication:** Login ผ่าน `POST /api/auth/login` รับ JWT เก็บใน Client และแนบผ่าน `Authorization: Bearer <token>` ใน `src/services/client.ts`
2. **Session Expiry & Return URL:** เมื่อ Backend ตอบ `401` ตัว HTTP Client กลางจะล้าง Token และเปิด `LoginModal` พร้อมรักษา `intendedPage` หลัง Login สำเร็จ (`user` → `#/overview`, `admin` → `#/admin`)
3. **Strict Role Isolation:** หน้าจอจำกัดสิทธิ์ตรวจผ่าน `RequireRole` และ `urlState.ts` (`getDefaultWorkspacePage`, `canAccessPage`) ควบคู่กับ `requireAuth` และ `requireRole('user')` / `requireRole('admin')` บน Express Backend
4. **URL Deep-Linking:** สถานะสำคัญ (`#/<page>?area=...&amphoe=...&tambon=...&tab=...`) ถูก Sync กับ URL ผ่าน `src/utils/urlState.ts` เพื่อให้ Refresh และแชร์ลิงก์ได้

## 4. Architecture Decision Records (ADR ย่อ)
| วันที่ | การตัดสินใจ | เหตุผลและ Trade-off |
| --- | --- | --- |
| `2026-12-03` | ใช้ `React.lazy` แยก Chunk รายหน้าและแยก Repository ตาม Role (`public/`, `agency/`, `admin/`) | ลดขนาด Bundle แรกของประชาชนไม่ให้โหลด Leaflet และโค้ดฝั่ง Admin โดยไม่ต้องเพิ่ม Library ภายนอก |
| `2026-12-03` | แยก Leaflet ออกจาก `MapPage.tsx` เป็น `useLeafletMap` + `useMapLayers` + `escapeHtml` tooltips | ลดขนาดไฟล์จาก 1,168 บรรทัดให้ทดสอบง่ายและป้องกัน XSS ใน HTML tooltip |
| `2026-12-03` | ใช้ CSS Semantic Tokens (`src/theme/tokens.css`) รองรับ Light/Dark และ `prefers-reduced-motion` | คุม Contrast WCAG AA และ Surface Step 2–4% โดยไม่พึ่ง Tailwind/CSS-in-JS runtime |
| `2026-12-10` | แยกบทบาท `admin` ออกจาก `user` เด็ดขาด และใช้ `tecnativa/docker-socket-proxy` แบบ Read-Only | ป้องกัน Privilege Escalation จาก Socket และให้แอดมินเน้นบำรุงรักษาและ Monitoring 4 เลเยอร์เต็มรูปแบบ |
