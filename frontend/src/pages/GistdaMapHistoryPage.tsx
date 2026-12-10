import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Maximize2,
  Pause,
  Play,
  Satellite,
  TrendingUp,
  X,
} from 'lucide-react'
import { formatGistdaTimestamp } from '../components/agency/GistdaHourlyLineChart'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../components/ui/PageState'
import { StatusBadge } from '../components/ui/StatusBadge'
import { ENV } from '../config/env'
import { type BoundaryMode } from '../features/map/components/MapControlHud'
import {
  type DensityStyleMode,
  type HistoryMapSelectedArea,
  useGistdaHistoryMapLayers,
} from '../features/map/hooks/useGistdaHistoryMapLayers'
import { useLeafletMap } from '../features/map/hooks/useLeafletMap'
import { agencyRepository } from '../services/agency/agencyRepository'
import { isAbortError } from '../services/client'
import type {
  AdminLevel,
  GistdaHourlyRange,
  GistdaMapHourOption,
  GistdaMapSnapshotPayload,
  LocationSelection,
  SisaketGeoData,
} from '../types/pm25'
import { AQI_LEVELS, getAqiLevel } from '../utils/aqi'

interface GistdaMapHistoryPageProps {
  geoData: SisaketGeoData
  initialRange?: GistdaHourlyRange
  initialRecordedAt?: string
  onOpenLineChart?: (params: {
    level: AdminLevel
    area: string
    range: GistdaHourlyRange
  }) => void
  onFilterChange?: (params: {
    range: GistdaHourlyRange
    dt: string
  }) => void
}

const AMPHOE_TAMBON_ZOOM_THRESHOLD = ENV.map.tambonZoomThreshold

const RANGE_OPTIONS: Array<{ key: GistdaHourlyRange; label: string }> = [
  { key: '24h', label: '24 ชม.' },
  { key: '48h', label: '48 ชม.' },
  { key: '7d', label: '7 วัน' },
  { key: 'all', label: 'ทั้งหมด' },
]

const EMPTY_SELECTION: LocationSelection = {
  amphoeId: null,
  tambonId: null,
  searchQuery: '',
}

export function GistdaMapHistoryPage({
  geoData,
  initialRange = '48h',
  initialRecordedAt,
  onOpenLineChart,
  onFilterChange,
}: GistdaMapHistoryPageProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)

  const [range, setRange] = useState<GistdaHourlyRange>(initialRange)
  const [hours, setHours] = useState<GistdaMapHourOption[]>([])
  const [hoursLoading, setHoursLoading] = useState<boolean>(true)
  const [hoursError, setHoursError] = useState<string | null>(null)

  const [selectedDt, setSelectedDt] = useState<string>(initialRecordedAt ?? '')
  const [snapshot, setSnapshot] = useState<GistdaMapSnapshotPayload | null>(null)
  const [snapLoading, setSnapLoading] = useState<boolean>(false)
  const [snapError, setSnapError] = useState<string | null>(null)

  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>('tambon')
  const [densityMode, setDensityMode] = useState<DensityStyleMode>('density')
  const [fillOpacity, setFillOpacity] = useState<number>(0.58)
  const [selectedArea, setSelectedArea] = useState<HistoryMapSelectedArea | null>(null)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)

  const snapshotCacheRef = useRef<Map<string, GistdaMapSnapshotPayload>>(new Map())

  const mapSelection = useMemo<LocationSelection>(() => {
    if (!selectedArea) return EMPTY_SELECTION
    return selectedArea.level === 'amphoe'
      ? { amphoeId: Number(selectedArea.code), tambonId: null, searchQuery: '' }
      : { amphoeId: null, tambonId: Number(selectedArea.code), searchQuery: '' }
  }, [selectedArea])

  const { mapRef, currentZoom, zoomToProvinceBounds } = useLeafletMap(
    mapContainerRef,
    geoData,
    mapSelection
  )

  const effectiveLayer: 'amphoe' | 'tambon' =
    boundaryMode === 'auto'
      ? currentZoom >= AMPHOE_TAMBON_ZOOM_THRESHOLD
        ? 'tambon'
        : 'amphoe'
      : boundaryMode

  // Load available GISTDA hours list
  const loadHours = useCallback(
    async (signal?: AbortSignal) => {
      setHoursLoading(true)
      setHoursError(null)
      try {
        const res = await agencyRepository.gistdaMapHours(range, signal)
        setHours(res.hours)
        setSelectedDt((prev) => {
          if (prev && res.hours.some((h) => h.recordedAt === prev)) return prev
          const last = res.hours[res.hours.length - 1]
          return last ? last.recordedAt : ''
        })
      } catch (err) {
        if (isAbortError(err)) return
        setHoursError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายการชั่วโมงย้อนหลังของ GISTDA ได้'
        )
      } finally {
        setHoursLoading(false)
      }
    },
    [range]
  )

  useEffect(() => {
    const controller = new AbortController()
    void loadHours(controller.signal)
    return () => controller.abort()
  }, [loadHours])

  // Load spatial snapshot for selectedDt (with instant cache hit)
  const loadSnapshot = useCallback(
    async (dt: string, signal?: AbortSignal) => {
      if (!dt) return
      const cached = snapshotCacheRef.current.get(dt)
      if (cached) {
        setSnapshot(cached)
        setSnapError(null)
        return
      }
      setSnapLoading(true)
      setSnapError(null)
      try {
        const res = await agencyRepository.gistdaMapSnapshot(dt, signal)
        snapshotCacheRef.current.set(dt, res)
        setSnapshot(res)
      } catch (err) {
        if (isAbortError(err)) return
        setSnapError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลแผนที่ GISTDA ในชั่วโมงนี้ได้'
        )
      } finally {
        setSnapLoading(false)
      }
    },
    []
  )

  useEffect(() => {
    if (!selectedDt) return
    const controller = new AbortController()
    void loadSnapshot(selectedDt, controller.signal)
    return () => controller.abort()
  }, [selectedDt, loadSnapshot])

  // Safe loop-free URL filter sync
  const onFilterChangeRef = useRef(onFilterChange)
  onFilterChangeRef.current = onFilterChange
  const lastSyncSigRef = useRef<string>('')

  useEffect(() => {
    if (!selectedDt) return
    const sig = `${range}|${selectedDt}`
    if (lastSyncSigRef.current === sig) return
    lastSyncSigRef.current = sig
    onFilterChangeRef.current?.({ range, dt: selectedDt })
  }, [range, selectedDt])

  // Time-lapse playback timer
  useEffect(() => {
    if (!isPlaying || hours.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false)
      return
    }
    const timer = window.setInterval(() => {
      setSelectedDt((prev) => {
        const idx = hours.findIndex((h) => h.recordedAt === prev)
        if (idx === -1 || idx >= hours.length - 1) return hours[0].recordedAt
        return hours[idx + 1].recordedAt
      })
    }, 950)
    return () => window.clearInterval(timer)
  }, [isPlaying, hours])

  const amphoeMap = useMemo(() => {
    const m = new Map<string, GistdaMapSnapshotPayload['amphoes'][number]>()
    if (snapshot) {
      for (const a of snapshot.amphoes) m.set(String(a.ap_idn), a)
    }
    return m
  }, [snapshot])

  const tambonMap = useMemo(() => {
    const m = new Map<string, GistdaMapSnapshotPayload['tambons'][number]>()
    if (snapshot) {
      for (const t of snapshot.tambons) m.set(String(t.tb_idn), t)
    }
    return m
  }, [snapshot])

  // Sync selectedArea values when snapshot hour changes
  const activeSelectedArea = useMemo<HistoryMapSelectedArea | null>(() => {
    if (!selectedArea) return null
    if (selectedArea.level === 'amphoe') {
      const rec = amphoeMap.get(selectedArea.code)
      return rec
        ? {
            ...selectedArea,
            pm25: rec.pm25,
            pm25Avg24h: rec.pm25Avg24hr,
          }
        : selectedArea
    }
    const rec = tambonMap.get(selectedArea.code)
    return rec
      ? {
          ...selectedArea,
          parentNameTh: rec.ap_tn || selectedArea.parentNameTh,
          pm25: rec.pm25,
          pm25Avg24h: rec.pm25Avg24hr,
        }
      : selectedArea
  }, [selectedArea, amphoeMap, tambonMap])

  useGistdaHistoryMapLayers({
    mapRef,
    effectiveLayer,
    geoData,
    amphoeMap,
    tambonMap,
    densityMode,
    fillOpacity,
    selectedCode: selectedArea?.code ?? null,
    onSelectArea: (area) => setSelectedArea(area),
  })

  const currentIndex = useMemo(
    () => hours.findIndex((h) => h.recordedAt === selectedDt),
    [hours, selectedDt]
  )

  const handleStepHour = (delta: number) => {
    if (hours.length === 0) return
    setIsPlaying(false)
    const idx = currentIndex >= 0 ? currentIndex : hours.length - 1
    const nextIdx = Math.max(0, Math.min(hours.length - 1, idx + delta))
    setSelectedDt(hours[nextIdx].recordedAt)
  }

  const currentFmt = selectedDt ? formatGistdaTimestamp(selectedDt) : null
  const provPm =
    snapshot?.province?.pm25 ??
    snapshot?.summary.avgPm25 ??
    (currentIndex >= 0 ? hours[currentIndex]?.pm25 : null)
  const provAqi = provPm !== null && provPm !== undefined ? getAqiLevel(provPm) : null

  return (
    <div className="map-page-wrapper">
      <div className="map-canvas-container">
        <div
          ref={mapContainerRef}
          className="map-leaflet-mount"
          aria-label="แผนที่สีแสดงความหนาแน่นฝุ่น PM2.5 รายชั่วโมงจาก GISTDA"
        />

        {/* Top-Left Compact Controls HUD */}
        <div className="map-hud-top-left">
          <div className="map-hud-card section-stack" style={{ gap: '8px' }}>
            <div className="card-header-row">
              <StatusBadge tone="info" dot={false}>
                <Satellite size={12} />
                GISTDA รายชั่วโมง
              </StatusBadge>
              <span className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                ซูม {currentZoom.toFixed(1)}
              </span>
            </div>

            <div className="level-tabs" role="group" aria-label="ระดับขอบเขตข้อมูลบนแผนที่">
              {(['auto', 'amphoe', 'tambon'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`level-tab ${boundaryMode === mode ? 'active' : ''}`}
                  style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
                  onClick={() => {
                    setBoundaryMode(mode)
                    setSelectedArea(null)
                  }}
                >
                  {mode === 'auto' ? 'อัตโนมัติ' : mode === 'amphoe' ? 'อำเภอ (22)' : 'ตำบล (206)'}
                </button>
              ))}
            </div>

            <div className="level-tabs" role="group" aria-label="รูปแบบการลงสีแผนที่">
              <button
                type="button"
                className={`level-tab ${densityMode === 'density' ? 'active' : ''}`}
                style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
                onClick={() => setDensityMode('density')}
              >
                ความหนาแน่นสี
              </button>
              <button
                type="button"
                className={`level-tab ${densityMode === 'aqi' ? 'active' : ''}`}
                style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
                onClick={() => setDensityMode('aqi')}
              >
                เกณฑ์ 5 ระดับ
              </button>
            </div>

            <div className="gistda-map-opacity-row">
              <label htmlFor="gistda-map-opacity" className="subtle-meta" style={{ fontSize: '0.76rem' }}>
                ความทึบสี Overlay ({Math.round(fillOpacity * 100)}%)
              </label>
              <input
                id="gistda-map-opacity"
                type="range"
                min={0.3}
                max={0.9}
                step={0.05}
                value={fillOpacity}
                onChange={(e) => setFillOpacity(Number(e.target.value))}
                className="learn-range-input"
                style={{ maxWidth: '120px' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ flex: 1, minHeight: '32px', fontSize: '0.78rem' }}
                onClick={() => {
                  setSelectedArea(null)
                  zoomToProvinceBounds()
                }}
              >
                <Maximize2 size={13} />
                ดูทั้งจังหวัด
              </button>
            </div>
          </div>
        </div>

        {/* Top-Right Hourly Summary / Selected Polygon Readout */}
        <div className="gistda-map-top-right">
          <div className="map-hud-card section-stack" style={{ gap: '8px' }}>
            <div className="card-header-row">
              <span className="gistda-map-time-title tabular-nums">
                <Clock size={14} style={{ color: 'var(--accent-primary)' }} />
                {currentFmt ? currentFmt.fullLabel : 'กำลังโหลดเวลา...'}
              </span>
              {snapLoading && (
                <span className="subtle-meta" style={{ fontSize: '0.74rem' }}>
                  กำลังโหลด...
                </span>
              )}
            </div>

            {provPm !== null && provPm !== undefined && provAqi && (
              <div className="gistda-map-prov-row tabular-nums">
                <div>
                  <div className="subtle-meta" style={{ fontSize: '0.74rem' }}>
                    ภาพรวมจังหวัดศรีสะเกษ
                  </div>
                  <strong style={{ fontSize: '1.2rem', color: provAqi.color }}>
                    {provPm.toFixed(1)} <small style={{ fontWeight: 500, color: 'var(--text-muted)' }}>µg/m³</small>
                  </strong>
                </div>
                <span
                  className="aqi-pill"
                  style={{
                    backgroundColor: provAqi.badgeBg,
                    color: provAqi.badgeText,
                    borderColor: provAqi.borderColor,
                  }}
                >
                  {provAqi.labelTh}
                </span>
              </div>
            )}

            {snapshot && (
              <div className="gistda-map-minmax tabular-nums">
                <span>
                  สูงสุด: <strong>{snapshot.summary.maxNameTh || '-'}</strong> (
                  {snapshot.summary.maxPm25?.toFixed(1) ?? '—'})
                </span>
                <span>
                  ต่ำสุด: <strong>{snapshot.summary.minNameTh || '-'}</strong> (
                  {snapshot.summary.minPm25?.toFixed(1) ?? '—'})
                </span>
                <span>
                  เกินเกณฑ์ 37.5: <strong>{snapshot.summary.exceedAmphoeCount}</strong>/
                  {snapshot.summary.amphoeCount} อ.
                </span>
              </div>
            )}

            {activeSelectedArea && (
              <div className="gistda-map-selected-box tabular-nums">
                <div className="card-header-row">
                  <strong style={{ fontSize: '0.86rem' }}>
                    {activeSelectedArea.level === 'amphoe'
                      ? `อ.${activeSelectedArea.nameTh}`
                      : `ต.${activeSelectedArea.nameTh}`}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ minWidth: '24px', minHeight: '24px' }}
                    aria-label="ยกเลิกการเลือกพื้นที่"
                    onClick={() => setSelectedArea(null)}
                  >
                    <X size={13} />
                  </button>
                </div>
                {activeSelectedArea.parentNameTh && (
                  <span className="subtle-meta" style={{ fontSize: '0.75rem' }}>
                    อ.{activeSelectedArea.parentNameTh}
                  </span>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <strong
                    style={{
                      fontSize: '1.05rem',
                      color: getAqiLevel(activeSelectedArea.pm25).color,
                    }}
                  >
                    {activeSelectedArea.pm25.toFixed(1)} µg/m³
                  </strong>
                  <span className="subtle-meta" style={{ fontSize: '0.75rem' }}>
                    เฉลี่ย 24 ชม.: {activeSelectedArea.pm25Avg24h.toFixed(1)}
                  </span>
                </div>
                {onOpenLineChart && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    style={{ width: '100%', minHeight: '30px', fontSize: '0.78rem' }}
                    onClick={() =>
                      onOpenLineChart({
                        level: activeSelectedArea.level,
                        area: activeSelectedArea.code,
                        range,
                      })
                    }
                  >
                    <TrendingUp size={13} />
                    ดูกราฟเส้นรายชั่วโมงพื้นที่นี้
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Dock: Density Color Legend + Hourly Scrubber */}
        <div className="gistda-map-bottom-dock">
          <div className="gistda-map-legend-bar" aria-label="สเกลสีความหนาแน่น PM2.5">
            {densityMode === 'density' ? (
              <div className="gistda-density-scale tabular-nums">
                <strong style={{ fontSize: '0.76rem', whiteSpace: 'nowrap' }}>
                  ความหนาแน่น PM2.5 (µg/m³)
                </strong>
                <div className="gistda-density-ramp-wrap">
                  <div className="gistda-density-ramp" />
                  <div className="gistda-density-ticks">
                    <span>0</span>
                    <span>15</span>
                    <span>25</span>
                    <span>37.5</span>
                    <span>60</span>
                    <span>90+</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="legend-items tabular-nums">
                {AQI_LEVELS.map((lvl) => (
                  <div key={lvl.key} className="legend-item">
                    <span className="legend-swatch" style={{ background: lvl.fillColor }} />
                    <strong>{lvl.rangeText}</strong>
                    <span style={{ color: 'var(--text-secondary)' }}>{lvl.labelTh}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="gistda-time-scrubber-bar" aria-label="แถบเลือกชั่วโมงย้อนหลัง GISTDA">
            <div className="gistda-scrubber-top">
              <div className="level-tabs" role="tablist" aria-label="ช่วงเวลาย้อนหลัง">
                {RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="tab"
                    aria-selected={range === opt.key}
                    className={`level-tab ${range === opt.key ? 'active' : ''}`}
                    style={{ minHeight: '30px', fontSize: '0.78rem', padding: '0 10px' }}
                    onClick={() => {
                      setIsPlaying(false)
                      setRange(opt.key)
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="gistda-scrubber-actions">
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  disabled={currentIndex <= 0}
                  onClick={() => handleStepHour(-1)}
                  aria-label="ชั่วโมงก่อนหน้า"
                  title="ชั่วโมงก่อนหน้า"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={hours.length < 2}
                  onClick={() => setIsPlaying((p) => !p)}
                  style={{ minHeight: '32px', fontSize: '0.8rem' }}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'หยุด' : 'เล่นย้อนหลัง'}
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  disabled={currentIndex < 0 || currentIndex >= hours.length - 1}
                  onClick={() => handleStepHour(1)}
                  aria-label="ชั่วโมงถัดไป"
                  title="ชั่วโมงถัดไป"
                >
                  <ChevronRight size={16} />
                </button>

                <select
                  className="filter-select tabular-nums"
                  style={{ width: 'auto', minHeight: '32px', fontSize: '0.8rem' }}
                  value={selectedDt}
                  aria-label="เลือกวันและชั่วโมงจากรายการ"
                  onChange={(e) => {
                    setIsPlaying(false)
                    setSelectedDt(e.target.value)
                  }}
                >
                  {[...hours].reverse().map((h) => {
                    const fmt = formatGistdaTimestamp(h.recordedAt)
                    return (
                      <option key={h.recordedAt} value={h.recordedAt}>
                        {fmt.dateShort} {fmt.hourLabel} น. ({h.pm25.toFixed(1)} µg/m³)
                      </option>
                    )
                  })}
                </select>
              </div>
            </div>

            {hours.length > 1 && (
              <div className="gistda-scrubber-slider-row">
                <span className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                  {formatGistdaTimestamp(hours[0].recordedAt).dateShort}{' '}
                  {formatGistdaTimestamp(hours[0].recordedAt).hourLabel}
                </span>
                <input
                  type="range"
                  min={0}
                  max={hours.length - 1}
                  step={1}
                  value={currentIndex >= 0 ? currentIndex : hours.length - 1}
                  aria-label="เลื่อนเลือกชั่วโมงบนแผนที่"
                  onChange={(e) => {
                    setIsPlaying(false)
                    const idx = Number(e.target.value)
                    if (hours[idx]) setSelectedDt(hours[idx].recordedAt)
                  }}
                  className="learn-range-input"
                />
                <span className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                  {formatGistdaTimestamp(hours[hours.length - 1].recordedAt).dateShort}{' '}
                  {formatGistdaTimestamp(hours[hours.length - 1].recordedAt).hourLabel}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Overlay States (Loading / Empty / Error) */}
        {hoursLoading && hours.length === 0 && (
          <div className="gistda-map-state-overlay">
            <LoadingSkeleton variant="workspace" message="กำลังโหลดไทม์ไลน์แผนที่ GISTDA..." />
          </div>
        )}

        {hoursError && hours.length === 0 && (
          <div className="gistda-map-state-overlay">
            <ErrorState message={hoursError} onRetry={() => void loadHours()} />
          </div>
        )}

        {!hoursLoading && !hoursError && hours.length === 0 && (
          <div className="gistda-map-state-overlay">
            <EmptyState
              title="ยังไม่มีประวัติแผนที่ GISTDA รายชั่วโมง"
              description="ฐานข้อมูลยังไม่มี Snapshot รายอำเภอ/ตำบลของ GISTDA สำหรับช่วงเวลาที่เลือก"
              actionLabel="ลองโหลดใหม่"
              onAction={() => void loadHours()}
            />
          </div>
        )}

        {snapError && (
          <div className="gistda-map-toast-err" role="alert">
            <Layers size={14} />
            <span>{snapError}</span>
          </div>
        )}
      </div>
    </div>
  )
}
