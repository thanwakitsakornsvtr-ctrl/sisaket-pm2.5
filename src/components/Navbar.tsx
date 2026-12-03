import {
  Activity,
  BookOpen,
  Code2,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Map as MapIcon,
  RefreshCw,
  Shield,
  Wind,
} from 'lucide-react'
import { ENV } from '../config/env'
import type {
  AuthUser,
  DataHealthReport,
  DataSourceType,
  DateTimeInfo,
} from '../types/pm25'

export type AppPage =
  | 'public'
  | 'overview'
  | 'map'
  | 'agency'
  | 'json'
  | 'methodology'
  | 'admin'

interface NavbarProps {
  activePage: AppPage
  onChangePage: (page: AppPage) => void
  authUser: AuthUser | null
  onOpenLogin: () => void
  onLogout: () => void
  activeAlertCount: number
  source?: DataSourceType
  datetimeThai?: DateTimeInfo
  health?: DataHealthReport
  loading: boolean
  onRefresh: () => void
}

export function Navbar({
  activePage,
  onChangePage,
  authUser,
  onOpenLogin,
  onLogout,
  activeAlertCount,
  source,
  datetimeThai,
  health,
  loading,
  onRefresh,
}: NavbarProps) {
  return (
    <header className="navbar no-print">
      <div className="navbar-inner">
        <div className="brand">
          <div className="brand-icon">
            <Wind size={20} />
          </div>
          <div>
            <h1 className="brand-title">PM2.5 {ENV.province.nameTh}</h1>
            <div className="brand-subtitle">
              {authUser ? (
                <>
                  <span
                    className={`status-dot-inline ${source === 'live-gistda' ? 'live' : 'fallback'}`}
                  />
                  <span>
                    {source === 'live-gistda' ? 'GISTDA Live' : 'DB / Snapshot'}
                  </span>
                  {datetimeThai?.timeThai && <span>• {datetimeThai.timeThai}</span>}
                  {health?.isStale && (
                    <span style={{ color: '#b45309', fontWeight: 600 }}>
                      • ข้อมูลเก่ากว่า 2 ชม.
                    </span>
                  )}
                </>
              ) : (
                <span>ข้อมูลคุณภาพอากาศสำหรับประชาชน จ.ศรีสะเกษ</span>
              )}
            </div>
          </div>
        </div>

        <div className="nav-actions">
          {authUser ? (
            <>
              <nav className="page-tabs" aria-label="เมนูหลัก">
                <button
                  type="button"
                  className={`page-tab ${activePage === 'public' ? 'active' : ''}`}
                  onClick={() => onChangePage('public')}
                >
                  <Home size={14} />
                  สำหรับประชาชน
                </button>
                <button
                  type="button"
                  className={`page-tab ${activePage === 'overview' ? 'active' : ''}`}
                  onClick={() => onChangePage('overview')}
                >
                  <LayoutGrid size={14} />
                  ภาพรวม
                </button>
                <button
                  type="button"
                  className={`page-tab ${activePage === 'map' ? 'active' : ''}`}
                  onClick={() => onChangePage('map')}
                >
                  <MapIcon size={14} />
                  แผนที่
                </button>
                <button
                  type="button"
                  className={`page-tab ${activePage === 'agency' ? 'active' : ''}`}
                  onClick={() => onChangePage('agency')}
                >
                  <Activity size={14} />
                  ศูนย์ปฏิบัติการ
                  {activeAlertCount > 0 && (
                    <span className="nav-alert-badge">{activeAlertCount}</span>
                  )}
                </button>
                <button
                  type="button"
                  className={`page-tab ${activePage === 'json' ? 'active' : ''}`}
                  onClick={() => onChangePage('json')}
                >
                  <Code2 size={14} />
                  JSON/API
                </button>
                <button
                  type="button"
                  className={`page-tab ${activePage === 'methodology' ? 'active' : ''}`}
                  onClick={() => onChangePage('methodology')}
                >
                  <BookOpen size={14} />
                  ความน่าเชื่อถือ
                </button>
                {authUser.role === 'admin' && (
                  <button
                    type="button"
                    className={`page-tab ${activePage === 'admin' ? 'active' : ''}`}
                    onClick={() => onChangePage('admin')}
                  >
                    <Shield size={14} />
                    Admin
                  </button>
                )}
              </nav>

              <button
                type="button"
                className="btn"
                onClick={onRefresh}
                disabled={loading}
                title="รีเฟรชข้อมูล"
              >
                <RefreshCw size={14} className={loading ? 'spin' : ''} />
              </button>

              <div className="user-pill">
                <span>
                  {authUser.username} ({authUser.role})
                </span>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.76rem' }}
                  onClick={onLogout}
                  title="ออกจากระบบ"
                >
                  <LogOut size={13} />
                  ออก
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenLogin}
            >
              <LogIn size={15} />
              เข้าสู่ระบบหน่วยงาน / แอดมิน
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
