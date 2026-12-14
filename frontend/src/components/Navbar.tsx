import { useEffect, useState } from 'react'
import {
  Activity,
  BookOpen,
  Code2,
  Database,
  FileText,
  GraduationCap,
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
  TrendingUp,
  Users,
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
  activePage: AppPage
  onNavigate: (page: AppPage) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onOpenLogin: () => void
  onEnterWorkspace: () => void
}

export function PublicHeader({
  authUser,
  activePage,
  onNavigate,
  theme,
  onToggleTheme,
  onOpenLogin,
  onEnterWorkspace,
}: PublicHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    const mq = window.matchMedia('(min-width: 961px)')
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    mq.addEventListener('change', onMediaChange)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      mq.removeEventListener('change', onMediaChange)
    }
  }, [mobileMenuOpen])

  const handleMobileNav = (page: AppPage) => {
    setMobileMenuOpen(false)
    onNavigate(page)
  }

  return (
    <>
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
                คุณภาพอากาศวันนี้ • จ.{ENV.province.nameTh}
              </p>
            </div>
          </div>

          <div className="nav-actions public-desktop-actions">
            <nav className="public-top-nav" aria-label="เมนูหลักสำหรับประชาชน">
              <button
                type="button"
                className={`public-top-nav-item ${activePage === 'public' ? 'active' : ''}`}
                onClick={() => onNavigate('public')}
                aria-current={activePage === 'public' ? 'page' : undefined}
              >
                <Home size={14} />
                <span>คุณภาพอากาศ</span>
              </button>
              <button
                type="button"
                className={`public-top-nav-item ${activePage === 'learn' ? 'active' : ''}`}
                onClick={() => onNavigate('learn')}
                aria-current={activePage === 'learn' ? 'page' : undefined}
              >
                <GraduationCap size={14} />
                <span>เข้าใจค่าฝุ่น &amp; ลม</span>
              </button>
              <button
                type="button"
                className={`public-top-nav-item ${activePage === 'methodology' ? 'active' : ''}`}
                onClick={() => onNavigate('methodology')}
                aria-current={activePage === 'methodology' ? 'page' : undefined}
              >
                <BookOpen size={14} />
                <span>ที่มาของข้อมูล</span>
              </button>
              <button
                type="button"
                className={`public-top-nav-item ${activePage === 'manual' ? 'active' : ''}`}
                onClick={() => onNavigate('manual')}
                aria-current={activePage === 'manual' ? 'page' : undefined}
              >
                <FileText size={14} />
                <span>คู่มือใช้งาน</span>
              </button>
            </nav>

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
                className="btn public-agency-btn btn-sm"
                onClick={onEnterWorkspace}
              >
                {authUser.role === 'admin' ? (
                  <Shield size={14} />
                ) : (
                  <LayoutGrid size={14} />
                )}
                {authUser.role === 'admin'
                  ? 'เข้าพื้นที่ผู้ดูแลระบบ'
                  : 'เข้าพื้นที่หน่วยงาน'}
              </button>
            ) : (
              <button
                type="button"
                className="btn public-agency-btn btn-sm"
                onClick={onOpenLogin}
              >
                <LogIn size={14} />
                เข้าสู่ระบบหน่วยงาน
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-icon btn-sm public-hamburger-btn"
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-drawer"
            aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="public-mobile-backdrop no-print"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="public-mobile-drawer"
        className={`public-mobile-drawer no-print ${mobileMenuOpen ? 'open' : ''}`}
        aria-label="เมนูนำทาง"
      >
        <div className="public-mobile-drawer-header">
          <div className="brand-lockup">
            <BrandMark size={32} />
            <div className="brand-text-group">
              <strong style={{ fontSize: '0.96rem' }}>PM2.5 {ENV.province.nameTh}</strong>
              <span className="subtle-meta" style={{ fontSize: '0.75rem' }}>
                เมนูสำหรับประชาชน & หน่วยงาน
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="ปิดเมนู"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="public-mobile-drawer-nav">
          <div className="public-mobile-section-label">หน้าหลักและข้อมูล</div>
          <button
            type="button"
            className={`public-mobile-nav-item ${activePage === 'public' ? 'active' : ''}`}
            onClick={() => handleMobileNav('public')}
          >
            <Home size={17} />
            <span>คุณภาพอากาศวันนี้</span>
          </button>
          <button
            type="button"
            className={`public-mobile-nav-item ${activePage === 'learn' ? 'active' : ''}`}
            onClick={() => handleMobileNav('learn')}
          >
            <GraduationCap size={17} />
            <span>เข้าใจค่าฝุ่น &amp; ลม</span>
          </button>
          <button
            type="button"
            className={`public-mobile-nav-item ${activePage === 'methodology' ? 'active' : ''}`}
            onClick={() => handleMobileNav('methodology')}
          >
            <BookOpen size={17} />
            <span>ที่มาข้อมูล & ความน่าเชื่อถือ</span>
          </button>
          <button
            type="button"
            className={`public-mobile-nav-item ${activePage === 'manual' ? 'active' : ''}`}
            onClick={() => handleMobileNav('manual')}
          >
            <FileText size={17} />
            <span>คู่มือการใช้งาน (PDF)</span>
          </button>

          <div className="public-mobile-section-label">การแสดงผล</div>
          <button
            type="button"
            className="public-mobile-nav-item"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}</span>
            <span className="public-mobile-pill">
              {theme === 'dark' ? 'มืด' : 'สว่าง'}
            </span>
          </button>
        </nav>

        <div className="public-mobile-drawer-footer">
          {authUser ? (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                setMobileMenuOpen(false)
                onEnterWorkspace()
              }}
            >
              {authUser.role === 'admin' ? (
                <Shield size={16} />
              ) : (
                <LayoutGrid size={16} />
              )}
              {authUser.role === 'admin'
                ? `เข้าพื้นที่ผู้ดูแลระบบ (${authUser.username})`
                : `เข้าพื้นที่หน่วยงาน (${authUser.username})`}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                setMobileMenuOpen(false)
                onOpenLogin()
              }}
            >
              <LogIn size={16} />
              เข้าสู่ระบบหน่วยงาน
            </button>
          )}
        </div>
      </aside>
    </>
  )
}

interface WorkspaceShellNavProps {
  activePage: AppPage
  onChangePage: (page: AppPage) => void
  authUser: AuthUser
  onLogout: () => void
  activeAlertCount: number
  adminTab?: 'monitoring' | 'maintenance' | 'users'
  onSelectAdminTab?: (tab: 'monitoring' | 'maintenance' | 'users') => void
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
  learn: 'เข้าใจค่าฝุ่น & ลม',
  manual: 'คู่มือการใช้งานระบบ',
  overview: 'ภาพรวมจังหวัด',
  map: 'แผนที่เชิงพื้นที่ & ย้อนหลัง GIS',
  agency: 'ศูนย์เฝ้าระวังหน่วยงาน',
  'agency-manual': 'คู่มือปฏิบัติงานเจ้าหน้าที่',
  'gistda-history': 'ประวัติ PM2.5 รายชั่วโมง (GISTDA)',
  methodology: 'ที่มาและความน่าเชื่อถือ',
  admin: 'ศูนย์บำรุงรักษาและมอนิเตอร์ระบบ',
  json: 'เครื่องมือนักพัฒนา (JSON/API)',
}

export function WorkspaceSidebar({
  activePage,
  onChangePage,
  authUser,
  onLogout,
  activeAlertCount,
  adminTab = 'monitoring',
  onSelectAdminTab,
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
  | 'adminTab'
  | 'onSelectAdminTab'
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

  const goAdminTab = (tab: 'monitoring' | 'maintenance' | 'users') => {
    onToggleMobileSidebar(false)
    if (onSelectAdminTab) {
      onSelectAdminTab(tab)
    } else {
      onChangePage('admin')
    }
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
        aria-label={
          authUser.role === 'admin'
            ? 'เมนูพื้นที่ผู้ดูแลระบบ'
            : 'เมนูพื้นที่ทำงานหน่วยงาน'
        }
      >
        <div className="sidebar-top">
          {/* Height-matched 64px header aligned seamlessly with WorkspaceTopbar */}
          <div className="sidebar-header">
            <button
              type="button"
              className="brand-lockup brand-lockup-btn"
              onClick={() => go(authUser.role === 'admin' ? 'admin' : 'overview')}
              title={
                authUser.role === 'admin'
                  ? 'กลับหน้าศูนย์บำรุงรักษาระบบ'
                  : 'กลับหน้าภาพรวมจังหวัด'
              }
            >
              <BrandMark size={34} />
              {!desktopCollapsed && (
                <div className="brand-text-group">
                  <span className="brand-title">PM2.5 {ENV.province.nameTh}</span>
                  <span className="brand-subtext">
                    {authUser.role === 'admin'
                      ? 'ศูนย์บำรุงรักษาระบบ'
                      : 'ระบบปฏิบัติการหน่วยงาน'}
                  </span>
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
            {authUser.role === 'admin' ? (
              <>
                {!desktopCollapsed && (
                  <div className="sidebar-group-label">บำรุงรักษาระบบ</div>
                )}
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'admin' && adminTab === 'monitoring' ? 'active' : ''}`}
                  onClick={() => goAdminTab('monitoring')}
                  title="มอนิเตอร์ระบบ (4 เลเยอร์)"
                >
                  <span className="sidebar-nav-label">
                    <Activity size={17} />
                    {!desktopCollapsed && <span>มอนิเตอร์ระบบ</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'admin' && adminTab === 'maintenance' ? 'active' : ''}`}
                  onClick={() => goAdminTab('maintenance')}
                  title="บำรุงรักษาฐานข้อมูล & ตัวเก็บข้อมูล"
                >
                  <span className="sidebar-nav-label">
                    <Database size={17} />
                    {!desktopCollapsed && <span>บำรุงรักษาฐานข้อมูล</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'admin' && adminTab === 'users' ? 'active' : ''}`}
                  onClick={() => goAdminTab('users')}
                  title="จัดการบัญชีผู้ใช้"
                >
                  <span className="sidebar-nav-label">
                    <Users size={17} />
                    {!desktopCollapsed && <span>จัดการบัญชีผู้ใช้</span>}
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
              </>
            ) : (
              <>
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
                  className={`sidebar-nav-item ${activePage === 'gistda-history' ? 'active' : ''}`}
                  onClick={() => go('gistda-history')}
                  title="กราฟรายชม. GISTDA"
                >
                  <span className="sidebar-nav-label">
                    <TrendingUp size={17} />
                    {!desktopCollapsed && <span>กราฟรายชม. GISTDA</span>}
                  </span>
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
                <button
                  type="button"
                  className={`sidebar-nav-item ${activePage === 'agency-manual' ? 'active' : ''}`}
                  onClick={() => go('agency-manual')}
                  title="คู่มือเจ้าหน้าที่"
                >
                  <span className="sidebar-nav-label">
                    <FileText size={17} />
                    {!desktopCollapsed && <span>คู่มือเจ้าหน้าที่</span>}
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
  authUser,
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
  | 'authUser'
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
              {authUser.role === 'admin' ? (
                <>
                  <StatusBadge tone="info" dot={false}>
                    โหมดบำรุงรักษาระบบ
                  </StatusBadge>
                  <span>• Infrastructure &amp; Docker</span>
                </>
              ) : (
                <>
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
                </>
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
