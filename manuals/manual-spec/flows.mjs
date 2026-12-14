import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

function loadEnvMap() {
  const envPath = path.join(PROJECT_ROOT, '.env');
  const map = {};
  if (!existsSync(envPath)) return map;
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    map[k] = v;
  }
  return map;
}

function getOfficerCredentials() {
  const envFile = loadEnvMap();
  const username = process.env.SEED_USER_USERNAME || envFile.SEED_USER_USERNAME || 'officer';
  const password = process.env.SEED_USER_PASSWORD || envFile.SEED_USER_PASSWORD || '';
  if (!password) {
    throw new Error('Missing SEED_USER_PASSWORD in environment or .env for officer capture login.');
  }
  return { username, password };
}

async function loginOfficer(page, baseUrl) {
  const { username, password } = getOfficerCredentials();
  if (!page.url().includes('#/public')) {
    await page.goto(`${baseUrl}/#/public`, { waitUntil: 'networkidle' });
  }
  const userInput = page.locator('.modal-card input[type="text"]').first();
  if (!(await userInput.isVisible().catch(() => false))) {
    await page.locator('button:has-text("เข้าสู่ระบบหน่วยงาน")').first().click();
    await userInput.waitFor({ state: 'visible', timeout: 8000 });
  }
  await userInput.fill(username);
  await page.locator('.modal-card input[type="password"]').fill(password);
  await Promise.all([
    page.locator('h1:has-text("ภาพรวมจังหวัด")').waitFor({ state: 'visible', timeout: 15000 }),
    page.locator('.modal-card button[type="submit"]').click(),
  ]);
  await page.locator('.province-summary-card').waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(500);
}

export const publicFlow = {
  key: 'public',
  viewport: { width: 390, height: 844 },
  safeArea: { top: 68, bottom: 828 },
  async run({ page, baseUrl, capture, state }) {
    // 1. Main Atmospheric Hero & Search Dock
    await capture(
      '01_home_hero',
      '/#/public',
      [
        {
          label: 'วงกลมแสดงค่า PM2.5 ปัจจุบันและระดับคุณภาพอากาศ',
          locate: (p) => p.locator('.weather-dial-wrap').first(),
        },
        {
          label: 'ปุ่มแชร์สรุปค่าฝุ่น',
          locate: (p) => p.locator('button:has-text("แชร์สรุป")').first(),
        },
        {
          label: 'แผงข้อมูลลม อุณหภูมิ และแหล่งตรวจวัด',
          locate: (p) => p.locator('.weather-hud-grid').first(),
        },
        {
          label: 'ช่องค้นหาพื้นที่และปุ่มตำแหน่งของฉัน',
          locate: (p) => p.locator('.public-dock-section').first(),
        },
      ],
      {
        waitForText: 'PM2.5',
        beforeCapture: async (p) => {
          await p.evaluate(() => localStorage.removeItem('sisaket_pm25_pinned_places'));
          await p.locator('.weather-dial-value').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 2. Search Subdistrict & Pin Home/Work
    await capture(
      '02_search_pin',
      null,
      [
        {
          label: 'ปุ่มปักหมุดบ้าน',
          locate: (p) => p.locator('button:has-text("ปักบ้านแล้ว"), button:has-text("ปักหมุดบ้าน")').first(),
        },
        {
          label: 'ปุ่มปักหมุดที่ทำงาน',
          locate: (p) => p.locator('button:has-text("ปักที่ทำงานแล้ว"), button:has-text("ปักหมุดที่ทำงาน")').first(),
        },
        {
          label: 'ช่องค้นหาชื่อตำบล อำเภอ โรงเรียน หรือหมู่บ้าน',
          locate: (p) => p.locator('.public-pill-search').first(),
        },
      ],
      {
        scrollY: 105,
        beforeCapture: async (p) => {
          const input = p.locator('.public-pill-search input').first();
          await input.fill('เมืองเหนือ');
          const firstOption = p.locator('#public-area-listbox [role="option"]').first();
          await firstOption.waitFor({ state: 'visible', timeout: 8000 });
          await firstOption.click();
          await p.locator('button:has-text("ปักหมุดบ้าน")').waitFor({ state: 'visible', timeout: 10000 });
          await p.locator('button:has-text("ปักหมุดบ้าน")').click();
          await p.locator('.pinned-bar').waitFor({ state: 'visible', timeout: 5000 });
        },
      }
    );

    // 3. Pinned Shortcut Bar, Hourly Forecast Curve & Activity Windows
    await capture(
      '03_forecast_aqi',
      null,
      [
        {
          label: 'แถบทางลัดพื้นที่ปักหมุด (บ้าน / ที่ทำงาน)',
          locate: (p) => p.locator('.pinned-bar').first(),
        },
        {
          label: 'ป้ายช่วงเวลาที่เหมาะสมที่สุด',
          locate: (p) => p.locator('.best-window-pill').first(),
        },
        {
          label: 'กราฟแนวโน้มย้อนหลัง 24 ชม. และพยากรณ์ +3 ชม.',
          locate: (p) => p.locator('.weather-curve-wrap').first(),
        },
        {
          label: 'การ์ดสรุปช่วงเวลาทำกิจกรรม',
          locate: (p) => p.locator('.weather-windows-row').first(),
        },
      ],
      {
        scrollY: 750,
        beforeCapture: async (p) => {
          await p.locator('.weather-curve-wrap').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 4. Risk-Group Guidance Card
    await capture(
      '04_guidance_map',
      null,
      [
        {
          label: 'ปุ่มเลือกกลุ่มความเสี่ยง 5 กลุ่ม',
          locate: (p) => p.locator('.lifestyle-pills').first(),
        },
        {
          label: 'ปุ่มสลับดูครบทั้ง 5 กลุ่ม',
          locate: (p) => p.locator('.public-guidance-card button.hero-icon-pill').first(),
        },
        {
          label: 'กล่องคำแนะนำการปฏิบัติตัวเฉพาะกลุ่ม',
          locate: (p) => p.locator('.guidance-spotlight').first(),
        },
        {
          label: 'ปุ่มขยายแผนที่เรดาร์ 22 อำเภอแบบเต็มจอ',
          locate: (p) => p.locator('.public-map-card button.hero-icon-pill').first(),
        },
      ],
      {
        scrollY: 2220,
        beforeCapture: async (p) => {
          await p.locator('.public-guidance-card').waitFor({ state: 'visible', timeout: 10000 });
        },
      }
    );

    // 5. Fullscreen 22-District Radar Map Drawer
    await capture(
      '05_map_drawer',
      null,
      [
        {
          label: 'ปุ่มปิดหน้าต่างแผนที่',
          locate: (p) => p.locator('.drawer-panel button[aria-label="ปิดหน้าต่างด้านข้าง"]').first(),
          allowTopHeader: true,
        },
        {
          label: 'แผนที่เรดาร์ 22 อำเภอและจุดเครื่องวัดภาคพื้นดิน',
          locate: (p) => p.locator('.public-map-stage-lg').first(),
        },
        {
          label: 'รายการจัดอันดับค่าฝุ่นรายอำเภอ',
          locate: (p) => p.locator('.public-amphoe-rank-list').first(),
          allowBottomNav: true,
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('.public-map-card button.hero-icon-pill').first().click();
          await p.locator('.public-map-stage-lg').waitFor({ state: 'visible', timeout: 8000 });
        },
      }
    );

    // 6. Mobile Hamburger Navigation Drawer
    await capture(
      '06_mobile_menu',
      null,
      [
        {
          label: 'เมนูคุณภาพอากาศวันนี้',
          locate: (p) => p.locator('#public-mobile-drawer button:has-text("คุณภาพอากาศวันนี้")').first(),
        },
        {
          label: 'เมนูเข้าใจค่าฝุ่น & ลม',
          locate: (p) => p.locator('#public-mobile-drawer button:has-text("เข้าใจค่าฝุ่น")').first(),
        },
        {
          label: 'เมนูที่มาข้อมูล & ความน่าเชื่อถือ',
          locate: (p) => p.locator('#public-mobile-drawer button:has-text("ที่มาข้อมูล")').first(),
        },
        {
          label: 'ปุ่มสลับโหมดมืด/สว่างและทางเข้าเจ้าหน้าที่',
          locate: (p) => p.locator('#public-mobile-drawer .public-mobile-drawer-footer button').first(),
          allowBottomNav: true,
        },
      ],
      {
        beforeCapture: async (p) => {
          const closeDrawer = p.locator('.drawer-panel button[aria-label="ปิดหน้าต่างด้านข้าง"]');
          if (await closeDrawer.isVisible().catch(() => false)) {
            await closeDrawer.click();
            await p.waitForTimeout(200);
          }
          await p.locator('.public-hamburger-btn').first().click();
          await p.locator('#public-mobile-drawer.open').waitFor({ state: 'visible', timeout: 5000 });
        },
      }
    );

    // 7. Interactive Learning Center: PM2.5 vs PM10
    await capture(
      '07_learn_pm',
      '/#/learn?topic=pm',
      [
        {
          label: 'ตัวเลือก 3 สถานการณ์ค่าฝุ่น (PM10 vs PM2.5)',
          locate: (p) => p.locator('.learn-scenario-tabs').first(),
        },
        {
          label: 'ปุ่มทดลองสวมหน้ากากป้องกัน',
          locate: (p) => p.locator('.learn-mask-bar').first(),
        },
        {
          label: 'ภาพจำลองทางเดินหายใจและอนุภาคฝุ่น',
          locate: (p) => p.locator('.learn-stage-frame').first(),
        },
      ],
      {
        scrollY: 360,
        beforeCapture: async (p) => {
          const closeNav = p.locator('#public-mobile-drawer button[aria-label="ปิดเมนู"]');
          if (await closeNav.isVisible().catch(() => false)) {
            await closeNav.click();
            await p.waitForTimeout(250);
          }
          await p.locator('.learn-stage-frame').waitFor({ state: 'visible', timeout: 10000 });
        },
      }
    );

    // 8. Interactive Learning Center: Wind Dispersion
    await capture(
      '08_learn_wind',
      '/#/learn?topic=wind',
      [
        {
          label: 'แถบเลือก 3 หัวข้อการเรียนรู้',
          locate: (p) => p.locator('.learn-topic-nav').first(),
        },
        {
          label: 'แถบเลื่อนปรับความเร็วลมจำลอง',
          locate: (p) => p.locator('.learn-slider-group').first(),
        },
        {
          label: 'ปุ่มเลือกค่าลมตัวอย่างและค่าลมจริงศรีสะเกษ',
          locate: (p) => p.locator('.learn-preset-group').first(),
        },
        {
          label: 'ภาพจำลองการพัดกระจายฝุ่นตามความเร็วลม',
          locate: (p) => p.locator('.learn-stage-frame').first(),
        },
      ],
      {
        scrollY: 0,
        beforeCapture: async (p) => {
          await p.locator('.learn-slider-group').waitFor({ state: 'visible', timeout: 10000 });
        },
      }
    );

    // 9. Public Data Sources & Methodology
    await capture(
      '09_methodology',
      '/#/methodology',
      [
        {
          label: 'สรุป 3 ขั้นตอนการทำงานของระบบ',
          locate: (p) => p.locator('section[aria-label="3 ขั้นตอนการทำงาน"]').first(),
        },
        {
          label: 'ปุ่มอัปเดตข้อมูลล่าสุด',
          locate: (p) => p.locator('button:has-text("อัปเดตข้อมูล")').first(),
        },
        {
          label: 'การ์ดแหล่งข้อมูลและเครดิตหน่วยงาน',
          locate: (p) => p.locator('.pub-meth-credit-card').first(),
        },
      ],
      {
        scrollY: 360,
        beforeCapture: async (p) => {
          await p.locator('.pub-meth-credit-card').first().waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    return state;
  },
  async cleanup() {
    // No persistent backend records modified by public portal captures.
  },
};

export const officerFlow = {
  key: 'officer',
  viewport: { width: 1280, height: 800 },
  safeArea: { top: 68, bottom: 790 },
  async run({ page, baseUrl, capture, state }) {
    // 1. Login Modal (username prefilled, password blank for security)
    await capture(
      '01_login',
      '/#/public',
      [
        {
          label: 'ช่องกรอกชื่อผู้ใช้ (Username)',
          locate: (p) => p.locator('.modal-card input[type="text"]').first(),
        },
        {
          label: 'ช่องกรอกรหัสผ่าน (Password)',
          locate: (p) => p.locator('.modal-card input[type="password"]').first(),
        },
        {
          label: 'ปุ่มเข้าสู่ระบบ',
          locate: (p) => p.locator('.modal-card button[type="submit"]').first(),
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('button:has-text("เข้าสู่ระบบหน่วยงาน")').first().click();
          const userField = p.locator('.modal-card input[type="text"]').first();
          await userField.waitFor({ state: 'visible', timeout: 8000 });
          await userField.fill('officer');
        },
      }
    );

    // Authenticate as officer for protected screens
    await loginOfficer(page, baseUrl);

    // 2. Province Overview Workspace
    await capture(
      '02_overview',
      null,
      [
        {
          label: 'แถบเมนูด้านซ้ายสำหรับเจ้าหน้าที่',
          locate: (p) => p.locator('#workspace-sidebar nav.sidebar-nav-group').first(),
        },
        {
          label: 'การ์ดสรุปค่า PM2.5 ภาพรวมจังหวัด (GISTDA)',
          locate: (p) => p.locator('.province-summary-card').first(),
        },
        {
          label: 'แผงสอบทานข้ามแบบจำลอง (GISTDA vs CAMS) และพยากรณ์ 3 ชม.',
          locate: (p) => p.locator('.overview-top-grid > .simple-card').nth(1),
        },
        {
          label: 'แถบสรุปอำเภอและตำบลค่าฝุ่นสูงสุด/ต่ำสุด',
          locate: (p) => p.locator('.metric-strip').first(),
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('.metric-strip').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 3. District -> Tambon Drill-Down
    await capture(
      '03_overview_drilldown',
      null,
      [
        {
          label: 'ปุ่มกลับหน้ารวมอำเภอ',
          locate: (p) => p.locator('button:has-text("กลับหน้ารวมอำเภอ")').first(),
        },
        {
          label: 'ปุ่มเปิดพื้นที่นี้บนแผนที่ GIS',
          locate: (p) => p.locator('button:has-text("ดูบนแผนที่")').first(),
        },
        {
          label: 'ช่องค้นหา ตัวเรียงลำดับ และสลับโหมดการ์ด/ตาราง',
          locate: (p) => p.locator('.list-controls').first(),
        },
        {
          label: 'รายการค่าฝุ่นรายตำบล',
          locate: (p) => p.locator('.cards-grid, .table-wrap').first(),
        },
      ],
      {
        scrollY: 360,
        beforeCapture: async (p) => {
          await p.locator('.metric-strip-item').first().click();
          await p.locator('button:has-text("กลับหน้ารวมอำเภอ")').waitFor({ state: 'visible', timeout: 10000 });
        },
      }
    );

    // 4. Interactive GIS Map (Live All Sources)
    await capture(
      '04_map_live',
      '/#/map',
      [
        {
          label: 'แถบเลือกแหล่งข้อมูลแผนที่ 6 แหล่ง',
          locate: (p) => p.locator('.map-source-tabs').first(),
        },
        {
          label: 'แผงควบคุมขอบเขต สี Overlay และเลือกอำเภอ',
          locate: (p) => p.locator('.map-hud-card').first(),
        },
        {
          label: 'ปุ่มเปิดชั้นข้อมูล (เครื่องวัดจริง / ลม / จุดความร้อน)',
          locate: (p) => p.locator('.map-hud-card button:has-text("ชั้นข้อมูล")').first(),
        },
        {
          label: 'แถบคำอธิบายสีและสัญลักษณ์บนแผนที่',
          locate: (p) => p.locator('.map-legend').first(),
        },
      ],
      {
        settleMs: 1200,
        beforeCapture: async (p) => {
          await p.locator('.leaflet-interactive').first().waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 5. Map Detail Drawer (District Drill-Down + Ground Sensors)
    await capture(
      '05_map_detail',
      null,
      [
        {
          label: 'ตัวเลือกอำเภอบนแผนที่และโหมดระดับตำบล',
          locate: (p) => p.locator('.map-hud-card select[aria-label="เลือกอำเภอบนแผนที่"]').first(),
        },
        {
          label: 'แผงรายละเอียดพื้นที่ด้านขวา (Map Detail Drawer)',
          locate: (p) => p.locator('.map-inspector-panel').first(),
        },
        {
          label: 'ปุ่มเปิดดูกราฟเส้นรายชั่วโมงพื้นที่นี้',
          locate: (p) => p.locator('.map-inspector-panel button:has-text("ดูกราฟเส้นรายชั่วโมงพื้นที่นี้")').first(),
        },
      ],
      {
        settleMs: 1200,
        beforeCapture: async (p) => {
          await p.locator('.map-hud-card select[aria-label="เลือกอำเภอบนแผนที่"]').selectOption('3301');
          await p.locator('.map-inspector-panel').waitFor({ state: 'visible', timeout: 15000 });
          await p.locator('.map-inspector-panel button:has-text("ดูกราฟเส้นรายชั่วโมงพื้นที่นี้")').waitFor({ state: 'visible', timeout: 10000 });
        },
      }
    );

    // 6. GISTDA Hourly Map History Mode
    await capture(
      '06_map_history',
      null,
      [
        {
          label: 'สวิตช์สลับโหมด ล่าสุด (Live) / ย้อนหลังรายชม.',
          locate: (p) => p.locator('.map-time-mode-switch').first(),
        },
        {
          label: 'ตัวเลือกรูปแบบสี (ความหนาแน่นสี / เกณฑ์ 5 ระดับ)',
          locate: (p) => p.locator('div[aria-label="รูปแบบการลงสีแผนที่"]').first(),
        },
        {
          label: 'แถบควบคุมเวลาย้อนหลังและปุ่มเล่นอัตโนมัติ',
          locate: (p) => p.locator('.gistda-time-scrubber-bar').first(),
        },
        {
          label: 'แผงสรุปข้อมูลชั่วโมงที่เลือก',
          locate: (p) => p.locator('.gistda-drawer-time-banner').first(),
        },
      ],
      {
        settleMs: 1200,
        beforeCapture: async (p) => {
          await p.locator('button.map-source-tab[data-source="gistda"]').first().click();
          await p.locator('.map-time-mode-switch button:has-text("ย้อนหลังรายชม.")').first().click();
          await p.locator('.gistda-time-scrubber-bar').waitFor({ state: 'visible', timeout: 15000 });
          await p.locator('.gistda-drawer-time-banner').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 7. Agency War Room: Alerts & Watchlist
    await capture(
      '07_agency_alerts',
      '/#/agency?tab=alerts',
      [
        {
          label: 'ปุ่มส่งออก CSV (อำเภอ/ตำบล) และพิมพ์ PDF',
          locate: (p) => p.locator('.page-container > .simple-card .no-print').first(),
        },
        {
          label: 'แท็บย่อยศูนย์เฝ้าระวัง 3 มุมมอง',
          locate: (p) => p.locator('div[aria-label="มุมมองศูนย์เฝ้าระวัง"]').first(),
        },
        {
          label: 'ปุ่มเพิ่มพื้นที่เฝ้าระวัง (Watchlist)',
          locate: (p) => p.locator('button:has-text("เพิ่มพื้นที่เฝ้าระวัง")').first(),
        },
        {
          label: 'รายการแจ้งเตือนค่าฝุ่นเกินเกณฑ์ที่รอรับทราบ',
          locate: (p) => p.locator('.alert-banner-card, .data-table').first(),
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('button:has-text("เพิ่มพื้นที่เฝ้าระวัง")').waitFor({ state: 'visible', timeout: 15000 });
          await p.locator('.alert-banner-card, .data-table').first().waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 8. Agency Watchlist Add Drawer (opened as preview without submitting)
    await capture(
      '08_agency_drawer',
      null,
      [
        {
          label: 'เลือกระดับพื้นที่ (อำเภอ / ตำบล) และชื่อพื้นที่',
          locate: (p) => p.locator('#watchlist-drawer-form label.form-field').nth(1),
        },
        {
          label: 'กำหนดเกณฑ์แจ้งเตือน PM2.5 (µg/m³)',
          locate: (p) => p.locator('#watchlist-drawer-form label.form-field').nth(2),
        },
        {
          label: 'ปุ่มบันทึกกฎเฝ้าระวัง',
          locate: (p) => p.locator('#watchlist-drawer-form button[type="submit"]').first(),
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('button:has-text("เพิ่มพื้นที่เฝ้าระวัง")').first().click();
          await p.locator('#watchlist-drawer-form').waitFor({ state: 'visible', timeout: 8000 });
        },
      }
    );

    // 9. Agency History & Top 10 Districts
    await capture(
      '09_agency_history',
      '/#/agency?tab=history',
      [
        {
          label: 'ตัวเลือกพื้นที่และช่วงเวลาย้อนหลัง (24 ชม. / 7 วัน / 30 วัน)',
          locate: (p) => p.locator('select[aria-label="เลือกพื้นที่ดูประวัติ"]').first(),
        },
        {
          label: 'กราฟแนวโน้ม PM2.5 จากฐานข้อมูล SQLite',
          locate: (p) => p.locator('.history-chart-box').first(),
        },
        {
          label: 'ตาราง 10 อันดับอำเภอค่าฝุ่นสูงสุดและลม',
          locate: (p) => p.locator('.overview-top-grid > .simple-card').nth(1),
        },
      ],
      {
        beforeCapture: async (p) => {
          const closeDrawer = p.locator('.drawer-panel button[aria-label="ปิดหน้าต่างด้านข้าง"]');
          if (await closeDrawer.isVisible().catch(() => false)) {
            await closeDrawer.click();
          }
          await p.locator('.history-chart-box').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 10. Agency Hotspots (NASA FIRMS)
    await capture(
      '10_agency_hotspots',
      '/#/agency?tab=hotspots',
      [
        {
          label: 'ตัวกรองขอบเขตพื้นที่ (ศรีสะเกษ / ประเทศไทย / ทั้งโลก) และช่วงเวลา',
          locate: (p) => p.locator('.hotspot-filter-controls').first(),
        },
        {
          label: 'คู่มืออ่านค่ากำลังความร้อน (FRP) และความเชื่อมั่น (Confidence)',
          locate: (p) => p.locator('.hotspot-guide-card').first(),
        },
        {
          label: 'สถานะการเชื่อมต่อ NASA FIRMS และรายการจุดความร้อน',
          locate: (p) => p.locator('section.simple-card:has-text("จุดความร้อน (NASA FIRMS Hotspots)")').first(),
        },
      ],
      {
        scrollY: 110,
        beforeCapture: async (p) => {
          await p.locator('.hotspot-guide-card').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 11. GISTDA Hourly Line Chart Page
    await capture(
      '11_gistda_history',
      '/#/gistda-history',
      [
        {
          label: 'แท็บเลือกระดับพื้นที่ (ทั้งจังหวัด / รายอำเภอ / รายตำบล)',
          locate: (p) => p.locator('div[aria-label="เลือกระดับพื้นที่"]').first(),
        },
        {
          label: 'แท็บเลือกช่วงเวลาย้อนหลัง (24 ชม. / 48 ชม. / 7 วัน / ทั้งหมด)',
          locate: (p) => p.locator('div[aria-label="เลือกช่วงเวลาย้อนหลัง"]').first(),
        },
        {
          label: 'ปุ่มส่งออกข้อมูลกราฟเป็น CSV',
          locate: (p) => p.locator('button:has-text("ส่งออก CSV")').first(),
        },
        {
          label: 'กราฟเส้น PM2.5 รายชั่วโมงเฉพาะข้อมูล GISTDA',
          locate: (p) => p.locator('section[aria-label="กราฟเส้น PM2.5 รายชั่วโมง GISTDA"]').first(),
        },
      ],
      {
        beforeCapture: async (p) => {
          await p.locator('section[aria-label="กราฟเส้น PM2.5 รายชั่วโมง GISTDA"]').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    // 12. Officer Methodology & Cross-Source Pipeline
    await capture(
      '12_methodology',
      '/#/methodology',
      [
        {
          label: 'แถบเปรียบเทียบค่าฝุ่นล่าสุดข้าม 4 แหล่งข้อมูลหลัก',
          locate: (p) => p.locator('section[aria-label="เปรียบเทียบค่าล่าสุดข้ามแหล่งข้อมูล"]').first(),
        },
        {
          label: 'การ์ดรวบรวมข้อมูลต้นทาง 4 แหล่งหลัก (STAGE 01)',
          locate: (p) => p.locator('.pipeline-stage').first(),
        },
      ],
      {
        scrollY: 160,
        beforeCapture: async (p) => {
          await p.locator('section[aria-label="เปรียบเทียบค่าล่าสุดข้ามแหล่งข้อมูล"]').waitFor({ state: 'visible', timeout: 15000 });
        },
      }
    );

    return state;
  },
  async cleanup() {
    // Watchlist drawer was opened for display only without submitting; no DB writes occurred.
  },
};
