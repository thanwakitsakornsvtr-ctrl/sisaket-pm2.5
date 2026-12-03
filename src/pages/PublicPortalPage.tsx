import { useEffect, useState } from 'react'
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
} from 'lucide-react'
import { TrendSparkline } from '../components/TrendSparkline'
import { publicApi } from '../services/apiClient'
import type { PublicAreaPayload, PublicSearchItem } from '../types/pm25'

interface PinnedPlace {
  areaCode: string
  label: string
}

interface PinnedStorage {
  home?: PinnedPlace
  work?: PinnedPlace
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

export function PublicPortalPage() {
  const [area, setArea] = useState<PublicAreaPayload | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const [searchText, setSearchText] = useState('')
  const [searchResults, setSearchResults] = useState<PublicSearchItem[]>([])
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)

  const [pinned, setPinned] = useState<PinnedStorage>(loadPinnedPlaces)

  const loadOverview = async () => {
    setLoading(true)
    setError(null)
    setStatusMessage(null)
    try {
      const data = await publicApi.overview()
      setArea(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลได้')
    } finally {
      setLoading(false)
    }
  }

  const loadAreaCode = async (code: string, notice?: string) => {
    setLoading(true)
    setError(null)
    setStatusMessage(notice ?? null)
    try {
      const data = await publicApi.area(code)
      setArea(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลพื้นที่ได้')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOverview()
  }, [])

  // Debounced search for Tambon / Amphoe / School / Hospital / Village
  useEffect(() => {
    const q = searchText.trim()
    if (!q) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(() => {
      setSearching(true)
      publicApi
        .search(q)
        .then((res) => setSearchResults(res.results))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false))
    }, 280)
    return () => clearTimeout(timer)
  }, [searchText])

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
          const res = await publicApi.locate(
            pos.coords.latitude,
            pos.coords.longitude
          )
          if (res.area) {
            setArea(res.area)
          }
          if (res.insideSisaket && res.detectedLabel) {
            setStatusMessage(`ตำแหน่ง GPS ปัจจุบัน: ${res.detectedLabel}`)
          } else if (res.message) {
            setStatusMessage(res.message)
          }
        } catch (err) {
          setStatusMessage(
            err instanceof Error ? err.message : 'ค้นหาตำแหน่งจาก GPS ไม่สำเร็จ'
          )
        } finally {
          setLocating(false)
        }
      },
      () => {
        setLocating(false)
        setStatusMessage('ไม่สามารถเข้าถึงตำแหน่ง GPS ได้ กรุณาอนุญาตสิทธิ์ Location หรือค้นหาชื่อพื้นที่แทน')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const savePin = (slot: 'home' | 'work') => {
    if (!area || area.level === 'province') return
    const label =
      area.level === 'tambon'
        ? `ต.${area.nameTh} อ.${area.parentNameTh}`
        : `อ.${area.nameTh}`
    const next: PinnedStorage = {
      ...pinned,
      [slot]: { areaCode: area.areaCode, label },
    }
    setPinned(next)
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next))
    setStatusMessage(
      `ปักหมุด "${label}" เป็น${slot === 'home' ? 'บ้าน' : 'ที่ทำงาน'}เรียบร้อยแล้ว`
    )
  }

  if (loading && !area) {
    return (
      <div className="loading-screen">
        <Loader2 size={34} className="spin" color="#0284c7" />
        <div>กำลังโหลดสภาพอากาศจังหวัดศรีสะเกษ...</div>
      </div>
    )
  }

  if (error && !area) {
    return (
      <div className="loading-screen">
        <AlertCircle size={36} color="#dc2626" />
        <div>{error}</div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void loadOverview()}
        >
          ลองใหม่
        </button>
      </div>
    )
  }

  if (!area) return null

  const areaHeading =
    area.level === 'province'
      ? `ภาพรวมจังหวัด${area.nameTh}`
      : area.level === 'amphoe'
        ? `อำเภอ${area.nameTh}`
        : `ตำบล${area.nameTh} • อำเภอ${area.parentNameTh}`

  return (
    <main className="page-container" style={{ maxWidth: '1080px' }}>
      {/* 1. Location-First Bar: GPS, Smart Search, Pinned Places */}
      <section className="simple-card" style={{ marginBottom: '1rem' }}>
        <div className="public-location-bar">
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: '40px', whiteSpace: 'nowrap' }}
            onClick={handleUseGps}
            disabled={locating}
          >
            <Crosshair size={15} className={locating ? 'spin' : ''} />
            {locating ? 'กำลังค้นหาตำแหน่ง...' : 'ใช้ตำแหน่ง GPS ปัจจุบัน'}
          </button>

          <div className="public-search-wrap">
            <div className="search-box-inline" style={{ width: '100%', height: '40px' }}>
              <Search size={15} color="#64748b" />
              <input
                type="text"
                style={{ width: '100%' }}
                placeholder="ค้นหาชื่อ ตำบล, อำเภอ, โรงเรียน, รพ.สต. หรือหมู่บ้านในศรีสะเกษ..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
              {searching && <Loader2 size={14} className="spin" color="#64748b" />}
            </div>

            {searchResults.length > 0 && (
              <div className="search-dropdown">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="search-dropdown-item"
                    onClick={() => {
                      setSearchText('')
                      setSearchResults([])
                      void loadAreaCode(item.areaCode, `กำลังแสดงพื้นที่: ${item.label}`)
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                        {item.label}
                      </div>
                      <div className="subtle-meta">{item.sublabel}</div>
                    </div>
                    {item.pm25 !== undefined && (
                      <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.84rem' }}>
                        {item.pm25.toFixed(1)} µg/m³
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Pinned Buttons (Province / Home / Work) */}
        <div className="pinned-bar">
          <button
            type="button"
            className={`aqi-pill ${area.level === 'province' ? 'active' : ''}`}
            onClick={() => void loadOverview()}
          >
            ภาพรวมทั้งจังหวัด
          </button>

          {pinned.home ? (
            <button
              type="button"
              className={`aqi-pill ${area.areaCode === pinned.home.areaCode ? 'active' : ''}`}
              onClick={() =>
                void loadAreaCode(pinned.home!.areaCode, `พื้นที่ปักหมุด (บ้าน): ${pinned.home!.label}`)
              }
            >
              <Home size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              บ้าน: {pinned.home.label}
            </button>
          ) : null}

          {pinned.work ? (
            <button
              type="button"
              className={`aqi-pill ${area.areaCode === pinned.work.areaCode ? 'active' : ''}`}
              onClick={() =>
                void loadAreaCode(pinned.work!.areaCode, `พื้นที่ปักหมุด (ที่ทำงาน): ${pinned.work!.label}`)
              }
            >
              <Briefcase size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              ที่ทำงาน: {pinned.work.label}
            </button>
          ) : null}

          {area.level !== 'province' && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                style={{ fontSize: '0.76rem', padding: '0.28rem 0.6rem' }}
                onClick={() => savePin('home')}
              >
                <Bookmark size={12} />
                ปักหมุดเป็น "บ้าน"
              </button>
              <button
                type="button"
                className="btn"
                style={{ fontSize: '0.76rem', padding: '0.28rem 0.6rem' }}
                onClick={() => savePin('work')}
              >
                <Bookmark size={12} />
                ปักหมุดเป็น "ที่ทำงาน"
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <div className="public-status-note">
            <MapPin size={14} color="#0284c7" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {/* 2. Main Air Quality Status + Trust Note */}
      <section className="overview-top-grid">
        <div className="simple-card province-summary-card">
          <div>
            <div className="card-header-row">
              <span
                className="aqi-badge"
                style={{
                  background: '#f8fafc',
                  color: area.guidance.color,
                  border: `1px solid ${area.guidance.color}`,
                }}
              >
                คุณภาพอากาศ: {area.guidance.labelTh}
              </span>
              {area.avgWindSpeedKmh !== null &&
                area.avgWindSpeedKmh !== undefined && (
                  <span className="subtle-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Wind size={13} /> ลมเฉลี่ย {area.avgWindSpeedKmh} km/h
                  </span>
                )}
            </div>

            <h2 style={{ margin: '0.55rem 0 0.25rem', fontSize: '1.35rem' }}>
              {areaHeading}
            </h2>

            <div className="hero-pm-row" style={{ margin: '0.5rem 0' }}>
              <div>
                <span className="hero-pm-value" style={{ color: area.guidance.color }}>
                  {area.pm25.toFixed(1)}
                </span>
                <span className="pm-unit">µg/m³</span>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                เฉลี่ย 24 ชม.: <strong>{area.pm25Avg24h.toFixed(1)} µg/m³</strong>
              </div>
            </div>
          </div>

          <div className="trust-note-box">
            <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{area.trustNote}</span>
          </div>
        </div>

        {/* 3. Daily Activity Planner (24-48h) */}
        <div className="simple-card">
          <div className="card-header-row" style={{ marginBottom: '0.55rem' }}>
            <strong style={{ fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Clock size={16} color="#0284c7" />
              วางแผนเวลาทำกิจกรรมล่วงหน้า (24–48 ชม.)
            </strong>
          </div>

          {area.forecast ? (
            <>
              <div className="activity-windows-grid">
                {area.forecast.activityWindows.map((w) => (
                  <div key={w.windowLabel} className={`activity-window-item ${w.status}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem' }}>
                      <strong style={{ fontSize: '0.78rem' }}>{w.windowLabel}</strong>
                      <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>
                        {w.avgCamsPm25 !== null ? `~${w.avgCamsPm25} µg/m³` : '-'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {w.advice}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: '0.55rem' }}>
                <TrendSparkline
                  hourly={area.forecast.hourly}
                  gistdaValue={area.pm25}
                  height={76}
                />
              </div>
            </>
          ) : (
            <div className="subtle-meta">ไม่มีข้อมูลพยากรณ์รายชั่วโมงในขณะนี้</div>
          )}
        </div>
      </section>

      {/* 4. Actionable Guidance by 5 Population Groups */}
      <section className="simple-card">
        <h3 style={{ margin: '0 0 0.7rem', fontSize: '1.05rem' }}>
          คำแนะนำการปฏิบัติตัวสำหรับประชาชนและกลุ่มเสี่ยง
        </h3>
        <div className="guidance-list">
          {area.guidance.groups.map((g) => (
            <div key={g.group} className="guidance-row">
              <div className="guidance-group">
                {g.level === 'safe' ? (
                  <CheckCircle2 size={16} color="#059669" />
                ) : (
                  <AlertCircle
                    size={16}
                    color={g.level === 'alert' ? '#dc2626' : '#d97706'}
                  />
                )}
                <strong>{g.group}</strong>
              </div>
              <div className="guidance-action">{g.action}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
