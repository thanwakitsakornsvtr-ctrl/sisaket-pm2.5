import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
} from 'lucide-react'
import { formatGistdaTimestamp } from '../../../components/agency/GistdaHourlyLineChart'
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../components/ui/PageState'
import type {
  DensityStyleMode,
  GistdaHourlyRange,
  GistdaMapHourOption,
} from '../../../types/pm25'
import { AQI_LEVELS } from '../../../utils/aqi'

const RANGE_OPTIONS: Array<{ key: GistdaHourlyRange; label: string }> = [
  { key: '24h', label: '24 ชม.' },
  { key: '48h', label: '48 ชม.' },
  { key: '7d', label: '7 วัน' },
  { key: 'all', label: 'ทั้งหมด' },
]

interface GistdaTimeScrubberDockProps {
  range: GistdaHourlyRange
  hours: GistdaMapHourOption[]
  hoursLoading: boolean
  hoursError: string | null
  selectedDt: string
  currentIndex: number
  isPlaying: boolean
  snapError: string | null
  densityMode: DensityStyleMode
  drawerOpen: boolean
  onChangeRange: (range: GistdaHourlyRange) => void
  onSelectDt: (dt: string) => void
  onStepHour: (delta: number) => void
  onTogglePlay: () => void
  onRetryHours: () => void
}

export function GistdaTimeScrubberDock({
  range,
  hours,
  hoursLoading,
  hoursError,
  selectedDt,
  currentIndex,
  isPlaying,
  snapError,
  densityMode,
  drawerOpen,
  onChangeRange,
  onSelectDt,
  onStepHour,
  onTogglePlay,
  onRetryHours,
}: GistdaTimeScrubberDockProps) {
  return (
    <>
      <div
        className={`gistda-map-bottom-dock ${drawerOpen ? 'with-drawer-open' : ''}`}
      >
        <div
          className="gistda-map-legend-bar"
          aria-label="สเกลสีความหนาแน่น PM2.5"
        >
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
                  <span
                    className="legend-swatch"
                    style={{ background: lvl.fillColor }}
                  />
                  <strong>{lvl.rangeText}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {lvl.labelTh}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="gistda-time-scrubber-bar"
          aria-label="แถบเลือกชั่วโมงย้อนหลัง GISTDA"
        >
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
                  onClick={() => onChangeRange(opt.key)}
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
                onClick={() => onStepHour(-1)}
                aria-label="ชั่วโมงก่อนหน้า"
                title="ชั่วโมงก่อนหน้า"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={hours.length < 2}
                onClick={onTogglePlay}
                style={{ minHeight: '32px', fontSize: '0.8rem' }}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                {isPlaying ? 'หยุด' : 'เล่นย้อนหลัง'}
              </button>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                disabled={currentIndex < 0 || currentIndex >= hours.length - 1}
                onClick={() => onStepHour(1)}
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
                onChange={(e) => onSelectDt(e.target.value)}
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
              <span
                className="subtle-meta tabular-nums"
                style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}
              >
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
                  const idx = Number(e.target.value)
                  if (hours[idx]) onSelectDt(hours[idx].recordedAt)
                }}
                className="learn-range-input"
              />
              <span
                className="subtle-meta tabular-nums"
                style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}
              >
                {formatGistdaTimestamp(hours[hours.length - 1].recordedAt).dateShort}{' '}
                {formatGistdaTimestamp(hours[hours.length - 1].recordedAt).hourLabel}
              </span>
            </div>
          )}
        </div>
      </div>

      {hoursLoading && hours.length === 0 && (
        <div className="gistda-map-state-overlay">
          <LoadingSkeleton
            variant="workspace"
            message="กำลังโหลดไทม์ไลน์แผนที่ GISTDA..."
          />
        </div>
      )}

      {hoursError && hours.length === 0 && (
        <div className="gistda-map-state-overlay">
          <ErrorState message={hoursError} onRetry={onRetryHours} />
        </div>
      )}

      {!hoursLoading && !hoursError && hours.length === 0 && (
        <div className="gistda-map-state-overlay">
          <EmptyState
            title="ยังไม่มีประวัติแผนที่ GISTDA รายชั่วโมง"
            description="ฐานข้อมูลยังไม่มี Snapshot รายอำเภอ/ตำบลของ GISTDA สำหรับช่วงเวลาที่เลือก"
            actionLabel="ลองโหลดใหม่"
            onAction={onRetryHours}
          />
        </div>
      )}

      {snapError && (
        <div className="gistda-map-toast-err" role="alert">
          <Layers size={14} />
          <span>{snapError}</span>
        </div>
      )}
    </>
  )
}
