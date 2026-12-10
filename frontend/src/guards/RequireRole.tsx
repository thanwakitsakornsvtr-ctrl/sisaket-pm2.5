import type { ReactNode } from 'react'
import type { AuthUser, UserRole } from '../types/pm25'
import { RestrictedState } from '../components/ui/PageState'

interface RequireRoleProps {
  user: AuthUser | null
  allowedRoles: UserRole[]
  onGoHome: () => void
  children: ReactNode
}

export function RequireRole({
  user,
  allowedRoles,
  onGoHome,
  children,
}: RequireRoleProps) {
  if (!user) {
    return (
      <RestrictedState
        title="กรุณาเข้าสู่ระบบก่อนใช้งาน"
        reason="หน้านี้สงวนสิทธิ์สำหรับเจ้าหน้าที่หน่วยงานหรือผู้ดูแลระบบ"
        onBack={onGoHome}
        backLabel="กลับหน้าสำหรับประชาชน"
      />
    )
  }

  if (!allowedRoles.includes(user.role)) {
    const isOfficerOnly =
      allowedRoles.includes('user') && !allowedRoles.includes('admin')
    return (
      <RestrictedState
        title="สิทธิ์การใช้งานไม่เพียงพอ (403)"
        reason={
          isOfficerOnly
            ? 'หน้านี้จำกัดเฉพาะเจ้าหน้าที่ปฏิบัติการ (User) เท่านั้น บัญชีผู้ดูแลระบบเน้นเฉพาะการบำรุงรักษาและมอนิเตอร์ระบบ'
            : 'หน้านี้จำกัดเฉพาะผู้ดูแลระบบ (Admin) เท่านั้น บัญชีเจ้าหน้าที่ทั่วไปไม่สามารถเข้าถึงได้'
        }
        onBack={onGoHome}
        backLabel={
          isOfficerOnly ? 'กลับหน้าศูนย์บำรุงรักษาระบบ' : 'กลับหน้าภาพรวม'
        }
      />
    )
  }

  return <>{children}</>
}
