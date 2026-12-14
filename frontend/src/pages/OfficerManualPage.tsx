import { ManualViewer, type ManualQuickStep } from '../components/ManualViewer'

const OFFICER_QUICK_STEPS: ManualQuickStep[] = [
  {
    step: '01',
    title: 'ภาพรวมจังหวัด & สอบทานแบบจำลอง',
    detail: 'ดูค่าเฉลี่ยจังหวัด (GISTDA) เทียบ Open-Meteo CAMS พร้อมเจาะลึก 22 อำเภอ / 206 ตำบล',
    routeHint: '#/overview',
  },
  {
    step: '02',
    title: 'แผนที่ GIS 6 แหล่ง & ย้อนหลังรายชม.',
    detail: 'เปิดชั้นข้อมูลเครื่องวัดจริง ทิศทางลม จุดความร้อน และเล่นภาพย้อนหลัง GISTDA Time Scrubber',
    routeHint: '#/map',
  },
  {
    step: '03',
    title: 'ศูนย์เฝ้าระวัง Watchlist & ส่งออกรายงาน',
    detail: 'ตั้งเกณฑ์แจ้งเตือนรายตำบล กดรับทราบแจ้งเตือน ติดตามจุดความร้อน NASA FIRMS และส่งออก CSV/PDF',
    routeHint: '#/agency?tab=alerts',
  },
  {
    step: '04',
    title: 'กราฟรายชั่วโมง GISTDA & ท่อข้อมูล',
    detail: 'วิเคราะห์อนุกรมเวลารายชั่วโมง 24 ชม.–ทั้งหมด ส่งออก CSV และตรวจพิกัดสถานีอ้างอิง 16/22 อำเภอ',
    routeHint: '#/gistda-history',
  },
]

export function OfficerManualPage() {
  return (
    <ManualViewer
      roleLabel="คู่มือเจ้าหน้าที่หน่วยงาน"
      title="คู่มือปฏิบัติงานระบบ PM2.5 ศรีสะเกษ (สำหรับเจ้าหน้าที่หน่วยงาน)"
      subtitle="มาตรฐานการใช้งานสำหรับเจ้าหน้าที่เฝ้าระวังคุณภาพอากาศ สสจ. / ปภ. / อปท. ครอบคลุมแผนที่ GIS ศูนย์เฝ้าระวัง และการออกรายงาน"
      docCode="MAN-SSKPM25-OFFICER-01"
      version="v1.0"
      pageCount={25}
      pdfUrl="/manuals/manual-officer.pdf"
      downloadFilename="คู่มือการใช้งาน_สำหรับเจ้าหน้าที่หน่วยงาน.pdf"
      quickSteps={OFFICER_QUICK_STEPS}
      securityNote="คู่มือนี้สงวนไว้สำหรับเจ้าหน้าที่หน่วยงานที่ได้รับบัญชีจากผู้ดูแลระบบ โปรดเก็บรักษารหัสผ่านเป็นความลับและออกจากระบบทุกครั้งหลังใช้งานเครื่องส่วนกลาง"
    />
  )
}
