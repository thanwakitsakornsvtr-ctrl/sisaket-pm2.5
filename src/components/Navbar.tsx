import {
  Code2,
  LayoutGrid,
  Map as MapIcon,
  RefreshCw,
  Sliders,
  Wind,
} from 'lucide-react'
import { ENV } from '../config/env'
import type { DataSourceType, DateTimeInfo, SimulationConfig } from '../types/pm25'
import { SIMULATION_PRESETS } from '../utils/aqi'

export type AppPage = 'cards' | 'map' | 'json'

interface NavbarProps {
  activePage: AppPage
  onChangePage: (page: AppPage) => void
  source?: DataSourceType
  datetimeThai?: DateTimeInfo
  loading: boolean
  onRefresh: () => void
  simulation: SimulationConfig
  showSimPanel: boolean
  onToggleSimPanel: () => void
  onChangeSimulation: (sim: SimulationConfig) => void
}

export function Navbar({
  activePage,
  onChangePage,
  source,
  datetimeThai,
  loading,
  onRefresh,
  simulation,
  showSimPanel,
  onToggleSimPanel,
  onChangeSimulation,
}: NavbarProps) {
  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <Wind size={22} />
            </div>
            <div>
              <h1 className="brand-title">{ENV.app.title}</h1>
              <div className="brand-subtitle">
                {source === 'live-gistda' ? (
                  <span className="status-pill live">
                    <span className="pulse-dot" />
                    ข้อมูลจริง GISTDA Live
                  </span>
                ) : source === 'snapshot-fallback' ? (
                  <span className="status-pill fallback">
                    Snapshot Fallback
                  </span>
                ) : null}
                {datetimeThai?.dateThai && (
                  <span>
                    อัปเดต: {datetimeThai.dateThai} {datetimeThai.timeThai}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="nav-actions">
            <div className="page-tabs" role="tablist" aria-label="สลับหน้า">
              <button
                type="button"
                role="tab"
                aria-selected={activePage === 'cards'}
                className={`page-tab ${activePage === 'cards' ? 'active' : ''}`}
                onClick={() => onChangePage('cards')}
              >
                <LayoutGrid size={16} />
                รายการการ์ด
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activePage === 'map'}
                className={`page-tab ${activePage === 'map' ? 'active' : ''}`}
                onClick={() => onChangePage('map')}
              >
                <MapIcon size={16} />
                แผนที่ GeoJSON
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activePage === 'json'}
                className={`page-tab ${activePage === 'json' ? 'active' : ''}`}
                onClick={() => onChangePage('json')}
              >
                <Code2 size={16} />
                โครงสร้าง JSON / API
              </button>
            </div>

            <button
              type="button"
              className={`btn ${simulation.enabled ? 'btn-sim-active' : ''}`}
              onClick={onToggleSimPanel}
              title="จำลองสถานการณ์ค่าฝุ่น"
            >
              <Sliders size={15} />
              {simulation.enabled ? 'โหมดจำลอง: เปิด' : 'โหมดจำลอง'}
            </button>

            <button
              type="button"
              className="btn"
              onClick={onRefresh}
              disabled={loading}
              title="ดึงข้อมูลล่าสุดจาก GISTDA API"
            >
              <RefreshCw size={15} className={loading ? 'spin' : ''} />
              รีเฟรช
            </button>
          </div>
        </div>
      </header>

      {showSimPanel && (
        <div className="sim-banner">
          <div className="sim-banner-inner">
            <div>
              <strong>โหมดจำลองสถานการณ์ (Simulation):</strong>{' '}
              <span>
                ปรับค่าจำลองเพื่อทดสอบการเปลี่ยนสีและการแจ้งเตือนในพื้นที่ศรีสะเกษ
              </span>
            </div>
            <div className="sim-presets">
              {SIMULATION_PRESETS.map((preset) => {
                const isActive =
                  simulation.enabled === preset.enabled &&
                  simulation.offset === preset.offset &&
                  simulation.multiplier === preset.multiplier
                return (
                  <button
                    key={preset.scenarioLabel}
                    type="button"
                    className={`sim-chip ${isActive ? 'active' : ''}`}
                    onClick={() => onChangeSimulation(preset)}
                  >
                    {preset.scenarioLabel}
                  </button>
                )
              })}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  marginLeft: '0.4rem',
                  fontWeight: 600,
                }}
              >
                ปรับชดเชย (+{simulation.offset} µg/m³):
                <input
                  type="range"
                  min={-15}
                  max={80}
                  step={1}
                  value={simulation.offset}
                  onChange={(e) => {
                    const offset = Number(e.target.value)
                    onChangeSimulation({
                      enabled: offset !== 0,
                      offset,
                      multiplier: 1,
                      scenarioLabel:
                        offset === 0
                          ? 'ค่าจริง GISTDA'
                          : `ปรับเอง (${offset >= 0 ? '+' : ''}${offset})`,
                    })
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
