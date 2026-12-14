import { ManualViewer, type ManualQuickStep } from '../components/ManualViewer'

const PUBLIC_QUICK_STEPS: ManualQuickStep[] = [
  {
    step: '01',
    title: 'เช็กค่าฝุ่น & ค้นหาตำบล/GPS',
    detail: 'เปิดหน้าหลักแล้วพิมพ์ชื่อตำบล อำเภอ โรงเรียน รพ.สต. หรือกด "ตำแหน่งของฉัน" เพื่อระบุพื้นที่อัตโนมัติ',
    routeHint: '#/public',
  },
  {
    step: '02',
    title: 'ปักหมุดบ้านและที่ทำงาน',
    detail: 'เมื่อเลือกตำบลหรืออำเภอแล้ว กด "ปักหมุดบ้าน" หรือ "ปักหมุดที่ทำงาน" เพื่อสร้างทางลัดสลับดูได้ในแตะเดียว',
    routeHint: '#/public',
  },
  {
    step: '03',
    title: 'ดูแนวโน้ม 24 ชม. & คำแนะนำ 5 กลุ่ม',
    detail: 'เช็กช่วงเวลาที่อากาศดีที่สุดของวัน แผนที่เรดาร์ 22 อำเภอ และคำแนะนำเฉพาะเด็ก ผู้สูงอายุ และผู้ทำงานกลางแจ้ง',
    routeHint: '#/public',
  },
  {
    step: '04',
    title: 'ศูนย์เรียนรู้ & ที่มาของข้อมูล',
    detail: 'ทดลองจำลอง PM2.5 vs PM10, การสวมหน้ากาก N95, ความเร็วลม และตรวจสอบค่าจาก 5 หน่วยงาน',
    routeHint: '#/learn?topic=pm',
  },
]

export function PublicManualPage() {
  return (
    <ManualViewer
      roleLabel="คู่มือประชาชนทั่วไป"
      title="คู่มือการใช้งานระบบ PM2.5 ศรีสะเกษ (สำหรับประชาชน)"
      subtitle="แนะนำวิธีเช็กค่าฝุ่นรายตำบล ปักหมุดพื้นที่ประจำ วางแผนกิจกรรม 48 ชม. และใช้งานศูนย์เรียนรู้เรื่องฝุ่น-ลม"
      docCode="MAN-SSKPM25-PUBLIC-01"
      version="v1.0"
      pageCount={19}
      pdfUrl="/manuals/manual-public.pdf"
      downloadFilename="คู่มือการใช้งาน_สำหรับประชาชนทั่วไป.pdf"
      quickSteps={PUBLIC_QUICK_STEPS}
      securityNote="เอกสารนี้จัดทำสำหรับประชาชนทั่วไป ข้อมูลตำแหน่ง GPS ใช้เพื่อค้นหาตำบลภายใน จ.ศรีสะเกษ เท่านั้น และไม่จัดเก็บข้อมูลส่วนบุคคล"
    />
  )
}
