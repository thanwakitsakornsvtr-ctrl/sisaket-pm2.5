import { useState } from 'react'
import { ChevronDown, Clock, Layers, Maximize2, SlidersHorizontal, ZoomIn } from 'lucide-react'
import type {
  AmphoePm25,
  DensityStyleMode,
  HotspotTimeWindow,
  MapSourceMode,
} from '../../../types/pm25'
import { HOTSPOT_TIME_WINDOWS } from '../../../utils/hotspot'
import { StatusBadge } from '../../../components/ui/StatusBadge'

export type BoundaryMode = 'auto' | 'amphoe' | 'tambon'

interface MapControlHudProps {
  currentZoom: number
  effectiveLayer: 'amphoe' | 'tambon'
  boundaryMode: BoundaryMode
  onChangeBoundaryMode: (mode: BoundaryMode) => void
  amphoes: AmphoePm25[]
  selectedAmphoeId: number | null
  onSelectAmphoe: (amphoeId: number | null) => void
  onZoomToProvince: () => void
  onZoomToTambonLevel: () => void
  showSensors: boolean
  onToggleSensors: (checked: boolean) => void
  sensorCount: number
  showWind: boolean
  onToggleWind: (checked: boolean) => void
  windCount: number
  showHotspots: boolean
  onToggleHotspots: (checked: boolean) => void
  hotspotCount: number
  totalHotspotCount?: number
  hotspotConfigured: boolean
  hotspotWindow: HotspotTimeWindow
  onChangeHotspotWindow: (window: HotspotTimeWindow) => void
  mapSource: MapSourceMode
  historyMode?: boolean
  densityMode: DensityStyleMode
  onChangeDensityMode: (mode: DensityStyleMode) => void
  fillOpacity: number
  onChangeFillOpacity: (opacity: number) => void
}

export function MapControlHud({
  currentZoom,
  effectiveLayer,
  boundaryMode,
  onChangeBoundaryMode,
  amphoes,
  selectedAmphoeId,
  onSelectAmphoe,
  onZoomToProvince,
  onZoomToTambonLevel,
  showSensors,
  onToggleSensors,
  sensorCount,
  showWind,
  onToggleWind,
  windCount,
  showHotspots,
  onToggleHotspots,
  hotspotCount,
  totalHotspotCount,
  hotspotConfigured,
  hotspotWindow,
  onChangeHotspotWindow,
  mapSource,
  historyMode = false,
  densityMode,
  onChangeDensityMode,
  fillOpacity,
  onChangeFillOpacity,
}: MapControlHudProps) {
  const [layersOpen, setLayersOpen] = useState(false)

  const activeLayerCount =
    (showSensors ? 1 : 0) +
    (showWind && windCount > 0 ? 1 : 0) +
    (showHotspots ? 1 : 0)

  const showChoroplethControls =
    historyMode || mapSource === 'all' || mapSource === 'gistda'

  return (
    <div className="map-hud-top-left">
      <div className="map-hud-card section-stack" style={{ gap: '8px' }}>
        <div className="card-header-row">
          <span
            className="tabular-nums"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.84rem',
              fontWeight: 700,
            }}
          >
            <Layers size={15} style={{ color: 'var(--accent-primary)' }} />
            ซูม {currentZoom.toFixed(1)}
          </span>
          <StatusBadge tone={effectiveLayer === 'amphoe' ? 'info' : 'warning'} dot={false}>
            {effectiveLayer === 'amphoe' ? 'ระดับอำเภอ (22)' : 'ระดับตำบล (206)'}
          </StatusBadge>
        </div>

        <div className="level-tabs" role="group" aria-label="โหมดแสดงขอบเขตแผนที่">
          <button
            type="button"
            className={`level-tab ${boundaryMode === 'auto' ? 'active' : ''}`}
            style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
            onClick={() => onChangeBoundaryMode('auto')}
          >
            อัตโนมัติ
          </button>
          <button
            type="button"
            className={`level-tab ${boundaryMode === 'amphoe' ? 'active' : ''}`}
            style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
            onClick={() => onChangeBoundaryMode('amphoe')}
          >
            อำเภอ
          </button>
          <button
            type="button"
            className={`level-tab ${boundaryMode === 'tambon' ? 'active' : ''}`}
            style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
            onClick={() => onChangeBoundaryMode('tambon')}
          >
            ตำบล
          </button>
        </div>

        {showChoroplethControls && (
          <>
            <div className="level-tabs" role="group" aria-label="รูปแบบการลงสีแผนที่">
              <button
                type="button"
                className={`level-tab ${densityMode === 'density' ? 'active' : ''}`}
                style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
                onClick={() => onChangeDensityMode('density')}
              >
                ความหนาแน่นสี
              </button>
              <button
                type="button"
                className={`level-tab ${densityMode === 'aqi' ? 'active' : ''}`}
                style={{ flex: 1, minHeight: '30px', fontSize: '0.78rem', padding: '0 8px' }}
                onClick={() => onChangeDensityMode('aqi')}
              >
                เกณฑ์ 5 ระดับ
              </button>
            </div>

            <div className="gistda-map-opacity-row">
              <label
                htmlFor="gistda-map-opacity"
                className="subtle-meta"
                style={{ fontSize: '0.76rem' }}
              >
                ความทึบสี Overlay ({Math.round(fillOpacity * 100)}%)
              </label>
              <input
                id="gistda-map-opacity"
                type="range"
                min={0.3}
                max={0.9}
                step={0.05}
                value={fillOpacity}
                onChange={(e) => onChangeFillOpacity(Number(e.target.value))}
                className="learn-range-input"
                style={{ maxWidth: '115px' }}
              />
            </div>
          </>
        )}

            {!historyMode &&
              (mapSource === 'nasa-firms' ||
                (mapSource === 'all' && showHotspots && (totalHotspotCount ?? hotspotCount) > 0)) && (
                <div className="map-hotspot-window-row">
                  <label
                    htmlFor="map-hotspot-window"
                    className="subtle-meta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Clock size={12} style={{ color: '#dc2626' }} />
                    ช่วงจุดความร้อน ({hotspotCount}
                    {totalHotspotCount !== undefined && totalHotspotCount !== hotspotCount
                      ? `/${totalHotspotCount}`
                      : ''}{' '}
                    จุด)
                  </label>
                  <select
                    id="map-hotspot-window"
                    className="filter-select tabular-nums"
                    style={{ width: 'auto', minHeight: '28px', fontSize: '0.76rem', padding: '2px 24px 2px 8px' }}
                    value={hotspotWindow}
                    onChange={(e) =>
                      onChangeHotspotWindow(e.target.value as HotspotTimeWindow)
                    }
                  >
                    {HOTSPOT_TIME_WINDOWS.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

        <select
          className="filter-select"
          style={{ minHeight: '34px', fontSize: '0.82rem' }}
          value={selectedAmphoeId ?? ''}
          aria-label="เลือกอำเภอบนแผนที่"
          onChange={(e) =>
            onSelectAmphoe(e.target.value ? Number(e.target.value) : null)
          }
        >
          <option value="">ทั้งจังหวัดศรีสะเกษ (22 อำเภอ)</option>
          {[...amphoes]
            .sort((a, b) => a.ap_tn.localeCompare(b.ap_tn, 'th'))
            .map((a) => (
              <option key={a.ap_idn} value={a.ap_idn}>
                อ.{a.ap_tn} ({a.pm25.toFixed(1)} µg/m³)
              </option>
            ))}
        </select>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ flex: 1 }}
            onClick={onZoomToProvince}
          >
            <Maximize2 size={13} />
            ทั้งจังหวัด
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ flex: 1 }}
            onClick={onZoomToTambonLevel}
          >
            <ZoomIn size={13} />
            ดูระดับตำบล
          </button>
          {!historyMode && mapSource === 'all' && (
            <button
              type="button"
              className="btn btn-sm"
              aria-expanded={layersOpen}
              onClick={() => setLayersOpen((o) => !o)}
            >
              <SlidersHorizontal size={13} />
              ชั้นข้อมูล ({activeLayerCount})
              <ChevronDown size={13} />
            </button>
          )}
        </div>

        {!historyMode && mapSource === 'all' && layersOpen && (
          <div className="map-layer-popover">
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={showSensors}
                  onChange={(e) => onToggleSensors(e.target.checked)}
                />
                เครื่องวัดจริง ({sensorCount})
              </span>
              <span className="subtle-meta" style={{ fontSize: '0.74rem' }}>
                Air4Thai 1 • DustBoy {Math.max(0, sensorCount - 1)}
              </span>
            </label>

            {windCount > 0 && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={showWind}
                  onChange={(e) => onToggleWind(e.target.checked)}
                />
                ทิศทางลม ({windCount} อำเภอ)
              </label>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={showHotspots}
                  onChange={(e) => onToggleHotspots(e.target.checked)}
                />
                จุดความร้อน ({hotspotCount})
              </span>
              {!hotspotConfigured && (
                <span style={{ fontSize: '0.72rem', color: 'var(--status-warning)', fontWeight: 600 }}>
                  ยังไม่เชื่อมต่อคีย์
                </span>
              )}
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
