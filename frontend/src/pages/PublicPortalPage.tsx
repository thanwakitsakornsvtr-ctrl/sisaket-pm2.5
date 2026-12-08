import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Crosshair,
  Home,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react'
import { PublicAirMapCard } from '../components/public/PublicAirMapCard'
import { PublicAqiGuideStrip } from '../components/public/PublicAqiGuideStrip'
import { PublicAtmosphericHero } from '../components/public/PublicAtmosphericHero'
import { PublicHourlyForecast } from '../components/public/PublicHourlyForecast'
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
import type {
  GeoCollection,
  PublicAreaPayload,
  PublicMapSummaryPayload,
  PublicSearchItem,
} from '../types/pm25'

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
  onOpenMethodology?: () => void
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

const GUIDANCE_BADGE_MAP: Record<
  'safe' | 'caution' | 'alert',
  { tone: 'success' | 'warning' | 'danger'; label: string }
> = {
  safe: { tone: 'success', label: 'ทำกิจกรรมได้ปกติ' },
  caution: { tone: 'warning', label: 'เฝ้าระวัง / พกแมสก์' },
  alert: { tone: 'danger', label: 'ควรเลี่ยงกลางแจ้ง' },
}

export function PublicPortalPage({
  initialAreaCode,
  onAreaCodeChange,
  onOpenMethodology,
}: PublicPortalPageProps) {
  const [area, setArea] = useState<PublicAreaPayload | null>(null)
  const [mapGeo, setMapGeo] = useState<GeoCollection | null>(null)
  const [mapSummary, setMapSummary] = useState<PublicMapSummaryPayload | null>(null)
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
  const [selectedGroupIdx, setSelectedGroupIdx] = useState(0)
  const [showAllGroups, setShowAllGroups] = useState(false)
  const [copiedSummary, setCopiedSummary] = useState(false)
  const copyTimerRef = useRef<number | null>(null)
  const searchWrapRef = useRef<HTMLDivElement | null>(null)
  const onAreaCodeChangeRef = useRef(onAreaCodeChange)
  onAreaCodeChangeRef.current = onAreaCodeChange

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    void Promise.all([
      publicRepository.districtsGeo(ctrl.signal),
      publicRepository.mapSummary(ctrl.signal),
    ])
      .then(([geo, summary]) => {
        setMapGeo(geo)
        setMapSummary(summary)
      })
      .catch((err: unknown) => {
        if (isAbortError(err)) return
        // Map card gracefully degrades without blocking primary air quality view
      })
    return () => ctrl.abort()
  }, [])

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
      <main className="public-portal-container">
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
  const safeGroupIdx =
    area.guidance.groups.length > 0
      ? Math.min(selectedGroupIdx, area.guidance.groups.length - 1)
      : 0
  const activeGroup = area.guidance.groups[safeGroupIdx]

  const handleCopySummary = async () => {
    const summaryText = [
      `${areaHeading}: ${area.pm25.toFixed(1)} µg/m³ (${area.guidance.labelTh})`,
      `เฉลี่ย 24 ชม. ${area.pm25Avg24h.toFixed(1)} µg/m³ • อัปเดต ${area.recordedAt || '-'}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(summaryText)
      setCopiedSummary(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedSummary(false), 2000)
    } catch {
      setStatusMessage(summaryText)
    }
  }

  return (
    <main className="public-portal-container">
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

      {/* 1. Hybrid Atmospheric Weather-Style PM2.5 Stage (Above-the-fold Priority) */}
      <PublicAtmosphericHero
        area={area}
        areaHeading={areaHeading}
        isHomePinned={pinned.home?.areaCode === area.areaCode}
        isWorkPinned={pinned.work?.areaCode === area.areaCode}
        copiedSummary={copiedSummary}
        onSavePin={savePin}
        onCopySummary={() => void handleCopySummary()}
      />

      {/* 2. Compact Location Search Dock & Pinned Places */}
      <section className="public-dock-section" aria-label="ค้นหาและสลับพื้นที่">
        <div className="public-location-bar">
          <div className="public-search-wrap" ref={searchWrapRef}>
            <div className="public-pill-search">
              <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} aria-hidden="true" />
              <input
                type="text"
                role="combobox"
                aria-expanded={searchOpen}
                aria-autocomplete="list"
                aria-controls="public-area-listbox"
                aria-label="ค้นหาชื่อตำบล อำเภอ โรงเรียน โรงพยาบาล หรือหมู่บ้าน"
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
                  style={{ color: 'var(--text-muted)', flexShrink: 0 }}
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

          <div className="public-dock-actions">
            <button
              type="button"
              className="btn btn-primary public-gps-btn"
              onClick={handleUseGps}
              disabled={locating}
            >
              <Crosshair size={16} className={locating ? 'spin' : ''} />
              {locating ? 'กำลังระบุ...' : 'ตำแหน่งของฉัน'}
            </button>

            <button
              type="button"
              className={`pinned-chip public-province-btn ${area.level === 'province' ? 'active' : ''}`}
              onClick={() => void loadArea(null, null)}
              disabled={refreshing}
            >
              ภาพรวมทั้งจังหวัด
            </button>
          </div>
        </div>

        {(pinned.home || pinned.work) && (
          <div className="pinned-bar">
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
          </div>
        )}

        {statusMessage && (
          <div className="public-status-note" role="status">
            <MapPin size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {/* 3. Hourly Forecast Curve & Activity Slot Strip (48h) */}
      {area.forecast ? (
        <PublicHourlyForecast
          currentPm25={area.pm25}
          forecast={area.forecast}
        />
      ) : (
        <PartialBanner
          tone="info"
          message="ไม่สามารถโหลดข้อมูลพยากรณ์รายชั่วโมงในขณะนี้ (ข้อมูลปัจจุบันยังใช้งานได้ตามปกติ)"
          onRetry={() =>
            void loadArea(area.level === 'province' ? null : area.areaCode)
          }
        />
      )}

      {/* 4. PM2.5 Thresholds & Health Impact Guide */}
      <PublicAqiGuideStrip currentPm25={area.pm25} />

      {/* 3. Care Group Switcher + Public PM2.5 Radar Map Preview */}
      <div className="public-bottom-grid">
        <section className="weather-panel public-guidance-card">
          <div className="weather-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 className="weather-panel-title">คำแนะนำตามกลุ่มความเสี่ยง</h3>
              {area.guidance.timeSlotLabel && (
                <StatusBadge tone="info" dot={false}>
                  {area.guidance.timeSlotLabel}
                </StatusBadge>
              )}
            </div>
            <button
              type="button"
              className="hero-icon-pill"
              onClick={() => setShowAllGroups((v) => !v)}
            >
              {showAllGroups ? 'ดูแบบเลือกทีละกลุ่ม' : `ดูครบทั้ง ${area.guidance.groups.length} กลุ่ม`}
            </button>
          </div>

          {!showAllGroups && activeGroup ? (
            <>
              <div className="lifestyle-pills" role="group" aria-label="เลือกกลุ่มเป้าหมาย">
                {area.guidance.groups.map((g, idx) => (
                  <button
                    key={g.group}
                    type="button"
                    className={`lifestyle-pill ${idx === safeGroupIdx ? 'active' : ''}`}
                    aria-pressed={idx === safeGroupIdx}
                    onClick={() => setSelectedGroupIdx(idx)}
                  >
                    {g.group}
                  </button>
                ))}
              </div>

              <div className="guidance-spotlight">
                <div style={{ flex: '1 1 280px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '1.02rem' }}>{activeGroup.group}</strong>
                    <StatusBadge tone={GUIDANCE_BADGE_MAP[activeGroup.level].tone}>
                      {GUIDANCE_BADGE_MAP[activeGroup.level].label}
                    </StatusBadge>
                  </div>
                  <p className="guidance-spotlight-text">{activeGroup.action}</p>
                </div>
              </div>
            </>
          ) : (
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
          )}
        </section>

        <PublicAirMapCard
          geo={mapGeo}
          summary={mapSummary}
          activeAreaCode={area.areaCode}
          activeParentCode={area.parentCode}
          onSelectAmphoe={(code, nameTh) =>
            void loadArea(code, `เลือกดูพื้นที่จากแผนที่: อำเภอ${nameTh}`)
          }
        />

        {onOpenMethodology && (
          <section className="public-provenance-banner" aria-label="ที่มาข้อมูลและแบบจำลอง">
            <div className="public-provenance-copy">
              <strong>ข้อมูลฝุ่นมาจากไหน?</strong>
              <p className="subtle-meta" style={{ margin: '2px 0 0' }}>
                ดูแผนผังการทำงานตั้งแต่ดาวเทียม Himawari (AOD) • กรมควบคุมมลพิษ (Air4Thai) • DustBoy • Open-Meteo จนถึงคำแนะนำรายกลุ่ม
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenMethodology}
            >
              <BookOpen size={14} />
              ดูเส้นทางข้อมูล
            </button>
          </section>
        )}
      </div>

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
