# Manual Configuration (`manual-config.md`)

> เอกสารตั้งค่าสำหรับสร้างคู่มือการใช้งานระบบ **PM2.5 ศรีสะเกษ (Sisaket PM2.5 Monitor)** แยกตามบทบาท
> สั่งสร้างโครงสร้าง `manual-spec/` อัตโนมัติด้วย:
> ```bash
> node manuals/engine/cli.mjs init --config manuals/manual-config.md --out manuals/manual-spec --force
> ```

---

## 1. Brand & URLs (ข้อมูลแบรนด์และลิงก์ระบบ)

- `brand_name` = PM2.5 ศรีสะเกษ
- `brand_tagline` = ระบบติดตาม สอบทาน และเฝ้าระวังคุณภาพอากาศ PM2.5 จังหวัดศรีสะเกษ
- `eyebrow` = USER MANUAL & STANDARD OPERATING GUIDE
- `production_url` = https://show.kitsakorn.com
- `local_url` = http://localhost:5174
- `url_caption` = เว็บไซต์ระบบจริง (Production URL):
- `logo_png` = ../frontend/public/icon-192.png
- `logo_svg` = ../frontend/public/favicon.svg

---

## 2. Document & Typography (ตั้งค่าเอกสารและฟอนต์)

- `language` = th
- `font_family` = TH Sarabun New
- `fonts_dir` = assets/fonts
- `doc_code_prefix` = MAN-SSKPM25
- `version` = v1.0
- `version_label` = เวอร์ชันเอกสาร:
- `date` = 2026-12-11
- `output_dir` = .
- `playwright_path` =

---

## 3. Capture & UI Audit (ตั้งค่าการถ่ายภาพและตรวจบั๊ก UI)

- `default_layout` = auto
- `default_viewport` = 390x844
- `safe_area_top` = 68
- `safe_area_bottom` = 828
- `device_scale_factor` = 2
- `auto_url_hygiene` = true
- `strict_overlap_gate` = true
- `write_audit_report` = true
- `bottom_nav_selector` =
- `preview_dpi` = 150

---

## 4. Roles & Manuals (รายชื่อบทบาทและคู่มือที่ต้องการสร้าง — 1 แถว = 1 เล่ม PDF)

| key | role_badge | cover_title | cover_subtitle | target_audience | primary_color | accent_color | layout | viewport | login_path | login_user | login_pass | output_filename |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| public | บทบาท: ประชาชนทั่วไป | คู่มือการใช้งานระบบ PM2.5 ศรีสะเกษ | สำหรับประชาชนทั่วไป (Public Portal Guide) | ประชาชนทั่วไป นักเรียน ผู้ปกครอง และผู้สนใจติดตามคุณภาพอากาศในจังหวัดศรีสะเกษ | #0F766E | #0284C7 | mobile | 390x844 | /#/public | | | คู่มือการใช้งาน_สำหรับประชาชนทั่วไป.pdf |
| officer | บทบาท: เจ้าหน้าที่หน่วยงาน | คู่มือการใช้งานระบบ PM2.5 ศรีสะเกษ | สำหรับเจ้าหน้าที่หน่วยงาน (Agency Operations Guide) | เจ้าหน้าที่เฝ้าระวังฝุ่นและผู้ปฏิบัติงานหน่วยงานภาครัฐ (สสจ. / ปภ. / องค์กรปกครองส่วนท้องถิ่น จ.ศรีสะเกษ) | #0F4C5C | #0369A1 | desktop | 1280x800 | /#/public | officer | | คู่มือการใช้งาน_สำหรับเจ้าหน้าที่หน่วยงาน.pdf |

---

## 5. PDPA / PII Scrubbing (คำที่ต้องปกปิดบนหน้าจอก่อนบันทึกภาพ)

> เพิ่มจากระบบ Dual-URL (`local_url` → `production_url`) ที่ทำงานให้อัตโนมัติแล้ว

| find | replace_with | note |
| :--- | :--- | :--- |
| http://localhost:5174 | https://show.kitsakorn.com | แทนที่ URL ท้องถิ่นเป็นโดเมนจริง |
| http://127.0.0.1:5174 | https://show.kitsakorn.com | แทนที่ Loopback IP เป็นโดเมนจริง |
| localhost:5174 | show.kitsakorn.com | แทนที่ Host ท้องถิ่น |

---

## 6. Support Contact (ช่องทางติดต่อท้ายเล่ม — ภาคผนวก ค)

| channel | value |
| :--- | :--- |
| เว็บไซต์ระบบจริง | https://show.kitsakorn.com |
| หน่วยงานผู้ดูแลระบบ | ศูนย์เฝ้าระวังคุณภาพอากาศ PM2.5 จังหวัดศรีสะเกษ (สสจ. / ปภ. ศรีสะเกษ) |
| การขอเปิดบัญชีเจ้าหน้าที่ / รีเซ็ตรหัสผ่าน | ติดต่อผู้ดูแลระบบ (System Administrator) ของหน่วยงาน |
| ช่วงเวลาให้บริการระบบ | เปิดให้บริการตลอด 24 ชั่วโมง (อัปเดตข้อมูลรายชั่วโมง) |

---

## 7. Workflow & Special Notes (ข้อกำหนดพิเศษสำหรับ AI Agent)

- `db_cleanup_note` = ห้ามสร้างหรือลบข้อมูลถาวรใน SQLite ระหว่างการถ่ายภาพ (กรณีหน้าต่างเพิ่ม Watchlist ให้เปิดตัวอย่างฟอร์มแล้วปิดโดยไม่กดส่ง)
- `pdpa_db_check_note` = ตรวจสอบข้อมูลในฐานข้อมูลก่อนเริ่มแคป ห้ามมีข้อมูลส่วนบุคคล ชื่อบุคคลจริง เบอร์โทรจริง หรือใบหน้าบุคคลจริงที่ไม่ได้รับอนุญาต
- `special_instructions` = ตรวจสอบความปลอดภัย รหัสผ่านต้องอ่านจาก Environment/.env เท่านั้น ห้ามฮาร์ดโค้ดในไฟล์สเปค และตรวจสอบภาพ Preview ทุกหน้าก่อนส่งมอบ
