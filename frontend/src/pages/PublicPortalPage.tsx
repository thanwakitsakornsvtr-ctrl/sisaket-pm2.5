import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  AlertCircle,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  Crosshair,
  Home,
  Info,
  Loader2,
  MapPin,
  Search,
  Wind,
  X,
} from 'lucide-react'
import { TrendSparkline } from '../components/TrendSparkline'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import {
  ErrorState,
  LoadingSkeleton,
  PartialBanner,
} from '../components/ui/PageState'
import { StatusBadge } from '../components/ui/StatusBadge'
import { ENV } from '../config/env'
import { isAbortError } from '../services/client'
import { publicRepository } from '../services/public/publicRepository'
import type { PublicAreaPayload, PublicSearchItem } from '../types/pm25'

interface PinnedPlace {
  areaCode: string
  label: string
}

interface PinnedStorage {
  home?: PinnedPlace
  work?: PinnedPlace
}

interface PublicPortalPageProps {
  initialAreaCode?: string | null
  onAreaCodeChange?: (areaCode: string | null) => void
}

const PINNED_STORAGE_KEY = 'sisaket_pm25_pinned_places'

function loadPinnedPlaces(): PinnedStorage {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as PinnedStorage) : {}
  } catch {
    return {}
  }
}

function isAreaDataStale(recordedAt: string): boolean {
  const ts = Date.parse(recordedAt)
  if (!Number.isFinite(ts)) return false
  const ageMinutes = (Date.now() - ts) / 60000
  return ageMinutes > ENV.gistda.staleThresholdMinutes
}

export function PublicPortalPage({
  initialAreaCode,
  onAreaCodeChange,
}: PublicPortalPageProps) {
  const [area, setArea] = useState<PublicAreaPayload | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const [searchText, setSearchText] = useState('')
  const [searchResults, setSearchResults] = useState<PublicSearchItem[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const [highlightIdx, setHighlightIdx] = useState<number>(-1)
  const [locating, setLocating] = useState(false)

  const [pinned, setPinned] = useState<PinnedStorage>(loadPinnedPlaces)
  const [pendingPinOverwrite, setPendingPinOverwrite] = useState<{
    slot: 'home' | 'work'
    label: string
    areaCode: string
  } | null>(null)
  const searchWrapRef = useRef<HTMLDivElement | null>(null)
  const onAreaCodeChangeRef = useRef(onAreaCodeChange)
  onAreaCodeChangeRef.current = onAreaCodeChange

  const loadArea = useCallback(
    async (
      code?: string | null,
      notice?: string | null,
      signal?: AbortSignal
    ) => {
      setError(null)
      if (notice !== undefined) setStatusMessage(notice)

      try {
        const data = code
          ? await publicRepository.area(code, signal)
          : await publicRepository.overview(signal)
        setArea(data)
        onAreaCodeChangeRef.current?.(data.level === 'province' ? null : data.areaCode)
      } catch (err) {
        if (isAbortError(err)) return
        setError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลคุณภาพอากาศได้'
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    []
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadArea(initialAreaCode ?? null, undefined, controller.signal)
    return () => controller.abort()
  }, [initialAreaCode, loadArea])

  // Close search dropdown on outside click
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  // Debounced search with cancellation
  useEffect(() => {
    const q = searchText.trim()
    if (!q) {
      setSearchResults([])
      setSearchError(null)
      setSearchOpen(false)
      setHighlightIdx(-1)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setSearchError(null)
      publicRepository
        .search(q, controller.signal)
        .then((res) => {
          setSearchResults(res.results)
          setSearchOpen(true)
          setHighlightIdx(res.results.length > 0 ? 0 : -1)
        })
        .catch((err) => {
          if (isAbortError(err)) return
          setSearchResults([])
          setSearchError('ค้นหาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
          setSearchOpen(true)
        })
        .finally(() => setSearching(false))
    }, 280)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [searchText])

  const selectSearchItem = (item: PublicSearchItem) => {
    setSearchText('')
    setSearchResults([])
    setSearchOpen(false)
    void loadArea(item.areaCode, `กำลังแสดงพื้นที่: ${item.label}`)
  }

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!searchOpen || searchResults.length === 0) {
      if (e.key === 'Escape') setSearchOpen(false)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightIdx((prev) => (prev + 1) % searchResults.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightIdx((prev) =>
        prev <= 0 ? searchResults.length - 1 : prev - 1
      )
    } else if (e.key === 'Enter' && highlightIdx >= 0) {
      e.preventDefault()
      selectSearchItem(searchResults[highlightIdx])
    } else if (e.key === 'Escape') {
      setSearchOpen(false)
    }
  }

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setStatusMessage('เบราว์เซอร์ของคุณไม่รองรับการระบุตำแหน่ง GPS')
      return
    }
    setLocating(true)
    setStatusMessage(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await publicRepository.locate(
            pos.coords.latitude,
            pos.coords.longitude
          )
          if (res.area) {
            setArea(res.area)
            onAreaCodeChange?.(
              res.area.level === 'province' ? null : res.area.areaCode
            )
          }
          if (res.insideSisaket && res.detectedLabel) {
            setStatusMessage(`ตำแหน่ง GPS ปัจจุบัน: ${res.detectedLabel}`)
          } else if (res.message) {
            setStatusMessage(res.message)
          }
        } catch (err) {
          setStatusMessage(
            err instanceof Error
              ? err.message
              : 'ค้นหาตำแหน่งจาก GPS ไม่สำเร็จ'
          )
        } finally {
          setLocating(false)
        }
      },
      () => {
        setLocating(false)
        setStatusMessage(
          'ไม่สามารถเข้าถึงตำแหน่ง GPS ได้ กรุณาอนุญาตสิทธิ์ตำแหน่ง หรือค้นหาชื่อพื้นที่แทน'
        )
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const applyPin = (slot: 'home' | 'work', areaCode: string, label: string) => {
    const next: PinnedStorage = {
      ...pinned,
      [slot]: { areaCode, label },
    }
    setPinned(next)
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next))
    setStatusMessage(
      `ปักหมุด "${label}" เป็น${slot === 'home' ? 'บ้าน' : 'ที่ทำงาน'}เรียบร้อยแล้ว`
    )
  }

  const savePin = (slot: 'home' | 'work') => {
    if (!area || area.level === 'province') return
    const label =
      area.level === 'tambon'
        ? `ต.${area.nameTh} อ.${area.parentNameTh}`
        : `อ.${area.nameTh}`
    const existing = pinned[slot]
    if (existing && existing.areaCode !== area.areaCode) {
      setPendingPinOverwrite({ slot, areaCode: area.areaCode, label })
      return
    }
    applyPin(slot, area.areaCode, label)
  }

  if (loading && !area) {
    return (
      <LoadingSkeleton
        variant="portal"
        message="กำลังโหลดสภาพอากาศจังหวัดศรีสะเกษ..."
      />
    )
  }

  if (error && !area) {
    return (
      <main className="page-container page-container-narrow">
        <ErrorState
          title="ไม่สามารถโหลดข้อมูลสภาพอากาศได้"
          message={error}
          onRetry={() => void loadArea(initialAreaCode ?? null)}
        />
      </main>
    )
  }

  if (!area) return null

  const areaHeading =
    area.level === 'province'
      ? `ภาพรวมจังหวัด${area.nameTh}`
      : area.level === 'amphoe'
        ? `อำเภอ${area.nameTh}`
        : `ตำบล${area.nameTh} • อำเภอ${area.parentNameTh}`

  const isStale = isAreaDataStale(area.recordedAt)

  return (
    <main className="page-container page-container-narrow public-page-with-thumb-bar">
      {error && area && (
        <PartialBanner
          message={error}
          timestampLabel={area.recordedAt}
          onRetry={() =>
            void loadArea(area.level === 'province' ? null : area.areaCode)
          }
        />
      )}

      {isStale && (
        <PartialBanner
          tone="warning"
          message="ข้อมูลสภาพอากาศรอบล่าสุดยังไม่อัปเดต (อายุเกิน 2 ชม.)"
          timestampLabel={area.recordedAt}
          onRetry={() =>
            void loadArea(area.level === 'province' ? null : area.areaCode)
          }
        />
      )}

      {/* 1. Location-First Search & Pinned Places */}
      <section className="profile-b-card section-stack" style={{ marginBottom: '16px' }}>
        <div className="public-location-bar">
          <button
            type="button"
            className="btn btn-primary"
            style={{ minHeight: '42px', whiteSpace: 'nowrap' }}
            onClick={handleUseGps}
            disabled={locating}
          >
            <Crosshair size={15} className={locating ? 'spin' : ''} />
            {locating ? 'กำลังระบุตำแหน่ง...' : 'ใช้ตำแหน่ง GPS ปัจจุบัน'}
          </button>

          <div className="public-search-wrap" ref={searchWrapRef}>
            <div className="search-box-inline" style={{ width: '100%', minHeight: '42px' }}>
              <Search size={15} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <input
                type="text"
                role="combobox"
                aria-expanded={searchOpen}
                aria-autocomplete="list"
                aria-controls="public-area-listbox"
                aria-label="ค้นหาชื่อตำบล อำเภอ โรงเรียน โรงพยาบาล หรือหมู่บ้าน"
                style={{ width: '100%' }}
                placeholder="ค้นหา ตำบล, อำเภอ, โรงเรียน, รพ.สต. หรือหมู่บ้าน..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => {
                  if (searchText.trim()) setSearchOpen(true)
                }}
              />
              {searching && (
                <Loader2
                  size={15}
                  className="spin"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
              )}
              {searchText && !searching && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: '28px', minWidth: '28px', padding: '0 4px' }}
                  onClick={() => {
                    setSearchText('')
                    setSearchResults([])
                    setSearchOpen(false)
                  }}
                  aria-label="ล้างคำค้นหา"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {searchOpen && (
              <div
                id="public-area-listbox"
                role="listbox"
                className="search-dropdown"
              >
                {searchError ? (
                  <div style={{ padding: '12px', fontSize: '0.86rem', color: 'var(--status-danger)' }}>
                    {searchError}
                  </div>
                ) : searchResults.length === 0 && !searching ? (
                  <div style={{ padding: '12px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    ไม่พบพื้นที่ที่ตรงกับ “{searchText}” ในจังหวัดศรีสะเกษ
                  </div>
                ) : (
                  searchResults.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={idx === highlightIdx}
                      className={`search-dropdown-item ${idx === highlightIdx ? 'highlighted' : ''}`}
                      onClick={() => selectSearchItem(item)}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="truncate" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                          {item.label}
                        </div>
                        <div className="subtle-meta truncate">{item.sublabel}</div>
                      </div>
                      {item.pm25 !== undefined && (
                        <span
                          className="tabular-nums"
                          style={{
                            fontWeight: 700,
                            color: 'var(--accent-primary)',
                            fontSize: '0.88rem',
                            flexShrink: 0,
                          }}
                        >
                          {item.pm25.toFixed(1)} µg/m³
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pinned-bar">
          <button
            type="button"
            className={`pinned-chip ${area.level === 'province' ? 'active' : ''}`}
            onClick={() => void loadArea(null, null)}
            disabled={refreshing}
          >
            ภาพรวมทั้งจังหวัด
          </button>

          {pinned.home && (
            <button
              type="button"
              className={`pinned-chip ${area.areaCode === pinned.home.areaCode ? 'active' : ''}`}
              onClick={() =>
                void loadArea(
                  pinned.home!.areaCode,
                  `พื้นที่ปักหมุด (บ้าน): ${pinned.home!.label}`
                )
              }
              disabled={refreshing}
            >
              <Home size={13} />
              <span className="truncate" style={{ maxWidth: 200 }}>
                บ้าน: {pinned.home.label}
              </span>
            </button>
          )}

          {pinned.work && (
            <button
              type="button"
              className={`pinned-chip ${area.areaCode === pinned.work.areaCode ? 'active' : ''}`}
              onClick={() =>
                void loadArea(
                  pinned.work!.areaCode,
                  `พื้นที่ปักหมุด (ที่ทำงาน): ${pinned.work!.label}`
                )
              }
              disabled={refreshing}
            >
              <Briefcase size={13} />
              <span className="truncate" style={{ maxWidth: 200 }}>
                ที่ทำงาน: {pinned.work.label}
              </span>
            </button>
          )}

          {area.level !== 'province' && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => savePin('home')}
              >
                <Bookmark size={13} />
                ปักหมุดเป็น “บ้าน”
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => savePin('work')}
              >
                <Bookmark size={13} />
                ปักหมุดเป็น “ที่ทำงาน”
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <div className="public-status-note" role="status">
            <MapPin size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {/* 2. Primary Air Quality Decision Card + 24-48h Activity Planner */}
      <section className="overview-top-grid">
        <div className="profile-b-card province-summary-card">
          <div>
            <div className="card-header-row">
              <span
                className="aqi-badge"
                style={{
                  background: 'var(--bg-inset)',
                  color: area.guidance.color,
                  border: `1px solid ${area.guidance.color}`,
                }}
              >
                ระดับคุณภาพอากาศ: {area.guidance.labelTh}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {area.avgWindSpeedKmh !== null &&
                  area.avgWindSpeedKmh !== undefined && (
                    <span className="subtle-meta tabular-nums" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Wind size={14} aria-hidden="true" /> ลม {area.avgWindSpeedKmh} km/h
                    </span>
                  )}
                <StatusBadge tone={area.hasGroundSensor ? 'success' : 'info'}>
                  {area.hasGroundSensor
                    ? `มีเครื่องวัดพื้นดิน ${area.groundSensorCount} จุด`
                    : 'ประมาณการจากดาวเทียม'}
                </StatusBadge>
              </div>
            </div>

            <h2 className="page-title" style={{ marginTop: '12px', marginBottom: '8px' }}>
              {areaHeading}
            </h2>

            <div className="hero-pm-row" style={{ marginBottom: '8px' }}>
              <div>
                <span className="hero-pm-value" style={{ color: area.guidance.color }}>
                  {area.pm25.toFixed(1)}
                </span>
                <span className="pm-unit">µg/m³</span>
              </div>
              <div className="subtle-meta tabular-nums">
                เฉลี่ย 24 ชม.:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {area.pm25Avg24h.toFixed(1)} µg/m³
                </strong>
              </div>
            </div>

            <div className="subtle-meta tabular-nums" style={{ marginBottom: '8px' }}>
              ข้อมูลรอบล่าสุด: {area.recordedAt || 'ไม่ระบุเวลา'}
            </div>
          </div>

          <div className="trust-note-box">
            <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
            <span>{area.trustNote}</span>
          </div>
        </div>

        <div className="profile-b-card section-stack">
          <div className="card-header-row">
            <h3 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={16} style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              วางแผนทำกิจกรรมล่วงหน้า (24–48 ชม.)
            </h3>
          </div>

          {area.forecast ? (
            <>
              <div className="activity-windows-grid">
                {area.forecast.activityWindows.map((w) => (
                  <div key={w.windowLabel} className={`activity-window-item ${w.status}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                      <strong style={{ fontSize: '0.84rem' }}>{w.windowLabel}</strong>
                      <span className="tabular-nums" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                        {w.avgCamsPm25 !== null ? `~${w.avgCamsPm25} µg/m³` : 'ยังไม่มีข้อมูล'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {w.advice}
                    </div>
                  </div>
                ))}
              </div>
              <TrendSparkline
                hourly={area.forecast.hourly}
                gistdaValue={area.pm25}
                height={80}
              />
            </>
          ) : (
            <PartialBanner
              tone="info"
              message="ไม่สามารถโหลดข้อมูลพยากรณ์รายชั่วโมงในขณะนี้ (ข้อมูลปัจจุบันยังใช้งานได้ตามปกติ)"
              onRetry={() =>
                void loadArea(area.level === 'province' ? null : area.areaCode)
              }
            />
          )}
        </div>
      </section>

      {/* 3. Actionable Guidance by Population Group */}
      <section className="profile-b-card">
        <h3 className="section-title" style={{ marginBottom: '12px' }}>
          คำแนะนำการปฏิบัติตัวสำหรับประชาชนและกลุ่มเสี่ยง
        </h3>
        <div className="guidance-list">
          {area.guidance.groups.map((g) => (
            <div key={g.group} className="guidance-row">
              <div className="guidance-group">
                {g.level === 'safe' ? (
                  <CheckCircle2 size={16} style={{ color: 'var(--status-success)' }} aria-hidden="true" />
                ) : (
                  <AlertCircle
                    size={16}
                    style={{
                      color:
                        g.level === 'alert'
                          ? 'var(--status-danger)'
                          : 'var(--status-warning)',
                    }}
                    aria-hidden="true"
                  />
                )}
                <strong>{g.group}</strong>
              </div>
              <div className="guidance-action">{g.action}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Mobile Thumb-Zone Action Bar */}
      <nav className="mobile-thumb-bar" aria-label="ทางลัดตำแหน่งพื้นที่">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleUseGps}
          disabled={locating}
        >
          <Crosshair size={15} />
          GPS ฉัน
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            pinned.home
              ? void loadArea(pinned.home.areaCode, `พื้นที่ปักหมุด (บ้าน): ${pinned.home.label}`)
              : savePin('home')
          }
        >
          <Home size={15} />
          {pinned.home ? 'บ้าน' : 'ปักหมุดบ้าน'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            pinned.work
              ? void loadArea(pinned.work.areaCode, `พื้นที่ปักหมุด (ที่ทำงาน): ${pinned.work.label}`)
              : void loadArea(null, null)
          }
        >
          <Briefcase size={15} />
          {pinned.work ? 'ที่ทำงาน' : 'ทั้งจังหวัด'}
        </button>
      </nav>

      <ConfirmDialog
        open={Boolean(pendingPinOverwrite)}
        title={`เปลี่ยนหมุด“${pendingPinOverwrite?.slot === 'home' ? 'บ้าน' : 'ที่ทำงาน'}”`}
        description={`ต้องการแทนที่หมุดเดิมด้วย “${pendingPinOverwrite?.label ?? ''}” หรือไม่?`}
        confirmLabel="บันทึกหมุดใหม่"
        onConfirm={() => {
          if (pendingPinOverwrite) {
            applyPin(
              pendingPinOverwrite.slot,
              pendingPinOverwrite.areaCode,
              pendingPinOverwrite.label
            )
          }
          setPendingPinOverwrite(null)
        }}
        onCancel={() => setPendingPinOverwrite(null)}
      />
    </main>
  )
}
