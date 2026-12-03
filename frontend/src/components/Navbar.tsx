import { useEffect } from 'react'
import {
  Activity,
  BookOpen,
  Code2,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Sun,
  X,
} from 'lucide-react'
import { BrandMark } from './BrandMark'
import { StatusBadge } from './ui/StatusBadge'
import { ENV } from '../config/env'
import type {
  AuthUser,
  DataHealthReport,
  DataSourceType,
  DateTimeInfo,
} from '../types/pm25'
import type { AppPage } from '../utils/urlState'

export type { AppPage }

interface PublicHeaderProps {
  authUser: AuthUser | null
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onOpenLogin: () => void
  onEnterWorkspace: () => void
}

export function PublicHeader({
  authUser,
  theme,
  onToggleTheme,
  onOpenLogin,
  onEnterWorkspace,
}: PublicHeaderProps) {
  return (
    <header className="navbar navbar-public no-print">
      <div className="navbar-inner navbar-inner-public">
        <div className="brand-lockup">
          <BrandMark size={38} />
          <div className="brand-text-group">
            <div className="brand-title-row">
              <h1 className="brand-title">PM2.5 {ENV.province.nameTh}</h1>
              <span className="brand-region-tag">GISTDA • GIS</span>
            </div>
            <p className="brand-subtitle">
              ศูนย์ข้อมูลคุณภาพอากาศสำหรับประชาชน จ.{ENV.province.nameTh}
            </p>
          </div>
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
            title={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {authUser ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onEnterWorkspace}
            >
              <LayoutGrid size={14} />
              เข้าพื้นที่หน่วยงาน
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenLogin}
            >
              <LogIn size={14} />
              เข้าสู่ระบบหน่วยงาน
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

interface WorkspaceShellNavProps {
  activePage: AppPage
  onChangePage: (page: AppPage) => void
  authUser: AuthUser
  onLogout: () => void
  activeAlertCount: number
  source?: DataSourceType
  datetimeThai?: DateTimeInfo
  health?: DataHealthReport
  loading: boolean
  onRefresh: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  mobileSidebarOpen: boolean
  onToggleMobileSidebar: (open: boolean) => void
  desktopCollapsed: boolean
  onToggleDesktopCollapsed: () => void
}

const PAGE_TITLES: Record<AppPage, string> = {
  public: 'มุมมองประชาชน',
  overview: 'ภาพรวมจังหวัด',
  map: 'แผนที่เชิงพื้นที่ GIS',
  agency: 'ศูนย์เฝ้าระวังหน่วยงาน',
  methodology: 'ที่มาและความน่าเชื่อถือ',
  admin: 'จัดการระบบและบัญชีผู้ใช้',
  json: 'เครื่องมือนักพัฒนา (JSON/API)',
}

export function WorkspaceSidebar({
  activePage,
  onChangePage,
  authUser,
  onLogout,
  activeAlertCount,
  mobileSidebarOpen,
  onToggleMobileSidebar,
  desktopCollapsed,
  onToggleDesktopCollapsed,
}: Pick<
  WorkspaceShellNavProps,
  | 'activePage'
  | 'onChangePage'
  | 'authUser'
  | 'onLogout'
  | 'activeAlertCount'
  | 'mobileSidebarOpen'
  | 'onToggleMobileSidebar'
  | 'desktopCollapsed'
  | 'onToggleDesktopCollapsed'
>) {
  // Close mobile drawer on Escape key and auto-clear if viewport widens past 960px
  useEffect(() => {
    if (!mobileSidebarOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleMobileSidebar(false)
    }
    const mq = window.matchMedia('(min-width: 961px)')
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) onToggleMobileSidebar(false)
    }
    window.addEventListener('keydown', onKeyDown)
    mq.addEventListener('change', onMediaChange)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      mq.removeEventListener('change', onMediaChange)
    }
  }, [mobileSidebarOpen, onToggleMobileSidebar])

  const go = (page: AppPage) => {
    onToggleMobileSidebar(false)
    onChangePage(page)
  }

  return (
    <>
      {mobileSidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => onToggleMobileSidebar(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="workspace-sidebar"
        className={`app-sidebar no-print ${mobileSidebarOpen ? 'open' : ''} ${desktopCollapsed ? 'collapsed' : ''}`}
        aria-label="เมนูพื้นที่ทำงานหน่วยงาน"
      >
        <div className="sidebar-top">
          {/* Height-matched 64px header aligned seamlessly with WorkspaceTopbar */}
          <div className="sidebar-header">
            <button
              type="button"
              className="brand-lockup brand-lockup-btn"
              onClick={() => go('overview')}
              title="กลับหน้าภาพรวมจังหวัด"
            >
              <BrandMark size={34} />
              {!desktopCollapsed && (
                <div className="brand-text-group">
                  <span className="brand-title">PM2.5 {ENV.province.nameTh}</span>
                  <span className="brand-subtext">ระบบปฏิบัติการหน่วยงาน</span>
                </div>
              )}
            </button>

            <button
              type="button"
              className="btn btn-icon btn-sm mobile-only-btn"
              onClick={() => onToggleMobileSidebar(false)}
              aria-label="ปิดเมนูด้านข้าง"
            >
              <X size={16} />
            </button>

            <button
              type="button"
              className="btn btn-icon btn-sm desktop-only-btn"
              onClick={onToggleDesktopCollapsed}
              aria-label={desktopCollapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
              title={desktopCollapsed ? 'ขยายแถบเมนู' : 'ย่อแถบเมนู'}
            >
              {desktopCollapsed ? (
                <PanelLeftOpen size={16} />
              ) : (
                <PanelLeftClose size={16} />
              )}
            </button>
          </div>

          <nav className="sidebar-nav-group">
            {!desktopCollapsed && (
              <div className="sidebar-group-label">เฝ้าระวังและวิเคราะห์</div>
            )}
            <button
              type="button"
              className={`sidebar-nav-item ${activePage === 'overview' ? 'active' : ''}`}
              onClick={() => go('overview')}
              title="ภาพรวมจังหวัด"
            >
              <span className="sidebar-nav-label">
                <LayoutGrid size={17} />
                {!desktopCollapsed && <span>ภาพรวมจังหวัด</span>}
              </span>
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${activePage === 'map' ? 'active' : ''}`}
              onClick={() => go('map')}
              title="แผนที่เชิงพื้นที่"
            >
              <span className="sidebar-nav-label">
                <MapIcon size={17} />
                {!desktopCollapsed && <span>แผนที่เชิงพื้นที่</span>}
              </span>
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${activePage === 'agency' ? 'active' : ''}`}
              onClick={() => go('agency')}
              title="ศูนย์เฝ้าระวัง"
            >
              <span className="sidebar-nav-label">
                <Activity size={17} />
                {!desktopCollapsed && <span>ศูนย์เฝ้าระวัง</span>}
              </span>
              {activeAlertCount > 0 && (
                <span className="nav-alert-badge">{activeAlertCount}</span>
              )}
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${activePage === 'methodology' ? 'active' : ''}`}
              onClick={() => go('methodology')}
              title="ความน่าเชื่อถือ"
            >
              <span className="sidebar-nav-label">
                <BookOpen size={17} />
                {!desktopCollapsed && <span>ความน่าเชื่อถือ</span>}
              </span>
            </button>

            {!desktopCollapsed && (
              <div className="sidebar-group-label">ช่องทางประชาชน</div>
            )}
            <button
              type="button"
              className={`sidebar-nav-item ${activePage === 'public' ? 'active' : ''}`}
              onClick={() => go('public')}
              title="หน้าสำหรับประชาชน"
            >
              <span className="sidebar-nav-label">
                <Home size={17} />
                {!desktopCollapsed && <span>หน้าสำหรับประชาชน</span>}
              </span>
            </button>

            {authUser.role === 'admin' && (
              <>
                {!desktopCollapsed && (
                  <div className="sidebar-group-label">ผู้ดูแลระบบ</div>
                )}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'admin' ? 'active' : ''}`}
                  onClick={() => go('admin')}
                  title="จัดการระบบและบัญชี"
                >
                  <span className="sidebar-nav-label">
                    <Shield size={17} />
                    {!desktopCollapsed && <span>จัดการระบบและบัญชี</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'json' ? 'active' : ''}`}
                  onClick={() => go('json')}
                  title="เครื่องมือนักพัฒนา"
                >
                  <span className="sidebar-nav-label">
                    <Code2 size={17} />
                    {!desktopCollapsed && <span>เครื่องมือนักพัฒนา</span>}
                  </span>
                </button>
              </>
            )}
          </nav>
        </div>

        <div className="sidebar-footer">
          {!desktopCollapsed && (
            <div className="sidebar-user-card">
              <strong style={{ fontSize: '0.86rem' }}>{authUser.username}</strong>
              <span className="subtle-meta" style={{ fontSize: '0.76rem' }}>
                {authUser.role === 'admin' ? 'ผู้ดูแลระบบ' : 'เจ้าหน้าที่หน่วยงาน'}
              </span>
            </div>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onToggleMobileSidebar(false)
              onLogout()
            }}
            title="ออกจากระบบ"
          >
            <LogOut size={14} />
            {!desktopCollapsed && <span>ออกจากระบบ</span>}
          </button>
        </div>
      </aside>
    </>
  )
}

export function WorkspaceTopbar({
  activePage,
  source,
  datetimeThai,
  health,
  loading,
  onRefresh,
  theme,
  onToggleTheme,
  mobileSidebarOpen,
  onToggleMobileSidebar,
}: Pick<
  WorkspaceShellNavProps,
  | 'activePage'
  | 'source'
  | 'datetimeThai'
  | 'health'
  | 'loading'
  | 'onRefresh'
  | 'theme'
  | 'onToggleTheme'
  | 'mobileSidebarOpen'
  | 'onToggleMobileSidebar'
>) {
  return (
    <header className="navbar navbar-workspace no-print">
      <div className="navbar-inner">
        <div className="navbar-left">
          <button
            type="button"
            className="btn btn-icon btn-sm mobile-only-btn"
            aria-expanded={mobileSidebarOpen}
            aria-controls="workspace-sidebar"
            onClick={() => onToggleMobileSidebar(!mobileSidebarOpen)}
            aria-label={mobileSidebarOpen ? 'ปิดเมนูด้านข้าง' : 'เปิดเมนูด้านข้าง'}
          >
            {mobileSidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <div className="mobile-only-brand" aria-hidden="true">
            <BrandMark size={30} />
          </div>

          <div style={{ minWidth: 0 }}>
            <h1 className="brand-title truncate">{PAGE_TITLES[activePage]}</h1>
            <div className="brand-subtitle tabular-nums">
              <StatusBadge tone={source === 'live-gistda' ? 'success' : 'warning'}>
                {source === 'live-gistda'
                  ? 'ข้อมูลสด GISTDA'
                  : 'ข้อมูลบันทึกล่าสุด (สำรอง)'}
              </StatusBadge>
              {datetimeThai?.timeThai && <span>• {datetimeThai.timeThai}</span>}
              {health?.isStale && (
                <StatusBadge tone="warning" dot={false}>
                  ไม่อัปเดตเกิน 2 ชม.
                </StatusBadge>
              )}
            </div>
          </div>
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด'}
            title={theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={onRefresh}
            disabled={loading}
            aria-label="รีเฟรชข้อมูลล่าสุด"
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span className="hide-on-xs">รีเฟรช</span>
          </button>
        </div>
      </div>
    </header>
  )
}
