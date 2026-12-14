import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SPEC_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(SPEC_DIR, "..");
export const OUT_DIR = ROOT_DIR;

export const BRAND = {
  "name": "PM2.5 ศรีสะเกษ",
  "tagline": "ระบบติดตาม สอบทาน และเฝ้าระวังคุณภาพอากาศ PM2.5 จังหวัดศรีสะเกษ",
  "eyebrow": "USER MANUAL & STANDARD OPERATING GUIDE",
  "productionUrl": "https://show.kitsakorn.com",
  "urlCaption": "เว็บไซต์ระบบจริง (Production URL):"
};

export const ASSET_CONFIG = {
  fontsDir: path.join(ROOT_DIR, "assets", "fonts"),
  logoPngPath: path.join(ROOT_DIR, "..", "frontend", "public", "icon-192.png"),
  logoSvgPath: path.join(ROOT_DIR, "..", "frontend", "public", "favicon.svg"),
};

export const THEMES = {
  "public": {
    "primary": "#0F766E",
    "accent": "#0284C7",
    "soft": "#EEF5F5",
    "border": "#BCD9D6",
    "phoneBorder": "#94A3B8"
  },
  "officer": {
    "primary": "#0F4C5C",
    "accent": "#0369A1",
    "soft": "#EEF2F4",
    "border": "#BCCDD1",
    "phoneBorder": "#94A3B8"
  }
};

export const CAPTURE_CONFIG = {
  baseUrl: process.env.MANUAL_BASE_URL || "http://localhost:5174",
  viewport: {"width":390,"height":844},
  safeArea: {"top":68,"bottom":828},
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
  autoUrlHygiene: true,
  strictOverlapGate: true,
  writeAuditReport: true,
  hygieneReplacements: [
  [
    "http://localhost:5174",
    "https://show.kitsakorn.com"
  ],
  [
    "http://127.0.0.1:5174",
    "https://show.kitsakorn.com"
  ],
  [
    "localhost:5174",
    "show.kitsakorn.com"
  ]
],
  audit: {
    bottomNavSelector: "nav[data-bottom-nav]",
    maxBottomNavLabelHeight: 24,
  },
};

export const CONTACT_LINES = [
  {
    "label": "เว็บไซต์ระบบจริง",
    "value": "https://show.kitsakorn.com"
  },
  {
    "label": "หน่วยงานผู้ดูแลระบบ",
    "value": "ศูนย์เฝ้าระวังคุณภาพอากาศ PM2.5 จังหวัดศรีสะเกษ (สสจ. / ปภ. ศรีสะเกษ)"
  },
  {
    "label": "การขอเปิดบัญชีเจ้าหน้าที่ / รีเซ็ตรหัสผ่าน",
    "value": "ติดต่อผู้ดูแลระบบ (System Administrator) ของหน่วยงาน"
  },
  {
    "label": "ช่วงเวลาให้บริการระบบ",
    "value": "เปิดให้บริการตลอด 24 ชั่วโมง (อัปเดตข้อมูลรายชั่วโมง)"
  }
];

export const WORKFLOW_NOTES = {
  "dbCleanupNote": "ห้ามสร้างหรือลบข้อมูลถาวรใน SQLite ระหว่างการถ่ายภาพ (กรณีหน้าต่างเพิ่ม Watchlist ให้เปิดตัวอย่างฟอร์มแล้วปิดโดยไม่กดส่ง)",
  "pdpaDbCheckNote": "ตรวจสอบข้อมูลในฐานข้อมูลก่อนเริ่มแคป ห้ามมีข้อมูลส่วนบุคคล ชื่อบุคคลจริง เบอร์โทรจริง หรือใบหน้าบุคคลจริงที่ไม่ได้รับอนุญาต",
  "specialInstructions": "ตรวจสอบความปลอดภัย รหัสผ่านต้องอ่านจาก Environment/.env เท่านั้น ห้ามฮาร์ดโค้ดในไฟล์สเปค และตรวจสอบภาพ Preview ทุกหน้าก่อนส่งมอบ"
};

export const PLAYWRIGHT_PATH = "";
