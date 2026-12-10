import {
  Activity,
  Box,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react'
import { EmptyState, ErrorState, LoadingSkeleton } from '../ui/PageState'
import { StatusBadge } from '../ui/StatusBadge'
import type {
  ApplicationMetrics,
  ContainersMetrics,
  DependenciesMetrics,
  InfrastructureMetrics,
  MonitoringOverview,
} from '../../types/pm25'
import {
  formatBytes,
  formatThaiDateTime,
  formatUptime,
  healthBadgeProps,
} from './formatters'

export type MonitorLayerTab = 'infra' | 'containers' | 'app' | 'deps'

interface AdminMonitoringPanelProps {
  activeLayer: MonitorLayerTab
  onSelectLayer: (layer: MonitorLayerTab) => void
  overview: MonitoringOverview | null
  infra: InfrastructureMetrics | null
  containers: ContainersMetrics | null
  appMetrics: ApplicationMetrics | null
  dependencies: DependenciesMetrics | null
  loading: boolean
  error: string | null
  probingDeps: boolean
  autoRefresh: boolean
  onToggleAutoRefresh: (enabled: boolean) => void
  onRefreshAll: () => void
  onProbeDependencies: () => void
}

function MeterBar({ pct, status }: { pct: number; status?: string }) {
  const clamped = Math.max(0, Math.min(100, pct))
  const toneClass =
    status === 'critical' || clamped >= 90
      ? 'critical'
      : status === 'warning' || clamped >= 78
        ? 'warning'
        : 'healthy'
  return (
    <div className="monitor-meter-track" aria-hidden="true">
      <div
        className={`monitor-meter-fill ${toneClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

export function AdminMonitoringPanel({
  activeLayer,
  onSelectLayer,
  overview,
  infra,
  containers,
  appMetrics,
  dependencies,
  loading,
  error,
  probingDeps,
  autoRefresh,
  onToggleAutoRefresh,
  onRefreshAll,
  onProbeDependencies,
}: AdminMonitoringPanelProps) {
  if (loading && !overview) {
    return (
      <LoadingSkeleton
        variant="workspace"
        message="กำลังอ่านสถานะระบบทั้ง 4 ชั้น..."
      />
    )
  }

  if (error && !overview) {
    return <ErrorState message={error} onRetry={onRefreshAll} />
  }

  const overallBadge = overview
    ? healthBadgeProps(overview.overallStatus)
    : null

  return (
    <div className="section-stack">
      {/* Toolbar */}
      <div className="monitor-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <h3 className="section-title" style={{ margin: 0 }}>
            สถานะระบบ 4 ชั้น (System Observability)
          </h3>
          {overallBadge && (
            <StatusBadge tone={overallBadge.tone}>
              ภาพรวม: {overallBadge.label}
            </StatusBadge>
          )}
          {overview && (
            <span className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
              อัปเดตเมื่อ {formatThaiDateTime(overview.collectedAt)}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <label className="monitor-autorefresh-toggle">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => onToggleAutoRefresh(e.target.checked)}
            />
            <span>รีเฟรชอัตโนมัติ (15 วินาที)</span>
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onRefreshAll}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            รีเฟรช
          </button>
        </div>
      </div>

      {/* 4-Pillar Compact Status Strip */}
      {overview && (
        <div className="monitor-pillar-strip">
          <button
            type="button"
            className={`monitor-pillar-card ${activeLayer === 'infra' ? 'active' : ''}`}
            onClick={() => onSelectLayer('infra')}
          >
            <div className="card-header-row">
              <span className="monitor-pillar-title">
                <Server size={15} />
                1. Infrastructure
              </span>
              <StatusBadge tone={healthBadgeProps(overview.infrastructure.status).tone}>
                {healthBadgeProps(overview.infrastructure.status).label}
              </StatusBadge>
            </div>
            <div className="monitor-pillar-value tabular-nums">
              CPU {overview.infrastructure.cpuPct.toFixed(1)}% · RAM{' '}
              {overview.infrastructure.ramPct.toFixed(1)}%
            </div>
            <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
              Disk {overview.infrastructure.diskPct.toFixed(1)}% · Net ↓
              {overview.infrastructure.rxKbps} / ↑{overview.infrastructure.txKbps} KB/s
            </div>
          </button>

          <button
            type="button"
            className={`monitor-pillar-card ${activeLayer === 'containers' ? 'active' : ''}`}
            onClick={() => onSelectLayer('containers')}
          >
            <div className="card-header-row">
              <span className="monitor-pillar-title">
                <Box size={15} />
                2. Containers
              </span>
              <StatusBadge tone={healthBadgeProps(overview.containers.status).tone}>
                {healthBadgeProps(overview.containers.status).label}
              </StatusBadge>
            </div>
            <div className="monitor-pillar-value tabular-nums">
              {overview.containers.dockerAvailable
                ? `${overview.containers.running} / ${overview.containers.total} Running`
                : 'โหมดนอก Docker'}
            </div>
            <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
              {overview.containers.dockerAvailable
                ? `Exited: ${overview.containers.exited} · Restarts: ${overview.containers.totalRestarts}`
                : 'เชื่อมต่อผ่าน Socket Proxy เมื่อรัน Docker'}
            </div>
          </button>

          <button
            type="button"
            className={`monitor-pillar-card ${activeLayer === 'app' ? 'active' : ''}`}
            onClick={() => onSelectLayer('app')}
          >
            <div className="card-header-row">
              <span className="monitor-pillar-title">
                <Activity size={15} />
                3. Application
              </span>
              <StatusBadge tone={healthBadgeProps(overview.application.status).tone}>
                {healthBadgeProps(overview.application.status).label}
              </StatusBadge>
            </div>
            <div className="monitor-pillar-value tabular-nums">
              {overview.application.avgLatencyMs.toFixed(1)} ms (P95{' '}
              {overview.application.p95LatencyMs.toFixed(1)})
            </div>
            <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
              {overview.application.rpm} req/min · Error 5xx{' '}
              {overview.application.errorRate5xxPct.toFixed(2)}%
            </div>
          </button>

          <button
            type="button"
            className={`monitor-pillar-card ${activeLayer === 'deps' ? 'active' : ''}`}
            onClick={() => onSelectLayer('deps')}
          >
            <div className="card-header-row">
              <span className="monitor-pillar-title">
                <Database size={15} />
                4. DB &amp; External API
              </span>
              <StatusBadge tone={healthBadgeProps(overview.dependencies.status).tone}>
                {healthBadgeProps(overview.dependencies.status).label}
              </StatusBadge>
            </div>
            <div className="monitor-pillar-value tabular-nums">
              API {overview.dependencies.externalHealthy}/
              {overview.dependencies.externalTotal} ปกติ
            </div>
            <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
              SQLite {overview.dependencies.dbLatencyMs.toFixed(2)} ms · SSL ต่ำสุด{' '}
              {overview.dependencies.minSslDaysRemaining !== null
                ? `${overview.dependencies.minSslDaysRemaining} วัน`
                : '—'}
            </div>
          </button>
        </div>
      )}

      {/* Layer 1: Infrastructure */}
      {activeLayer === 'infra' && (
        <section className="simple-card section-stack">
          <div className="card-header-row">
            <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Cpu size={17} />
              Infrastructure Metrics (Server / Container Resources)
            </h4>
            {infra && (
              <span className="subtle-meta tabular-nums">
                {infra.hostname} • {infra.platform} ({infra.arch}) • Node {infra.nodeVersion} • Uptime {formatUptime(infra.uptimeSeconds)}
              </span>
            )}
          </div>

          {!infra ? (
            <LoadingSkeleton variant="workspace" message="กำลังโหลดเมทริกซ์ฮาร์ดแวร์..." />
          ) : (
            <>
              <div className="monitor-resource-grid">
                <div className="monitor-resource-box">
                  <div className="card-header-row">
                    <strong>CPU Utilization</strong>
                    <span className="tabular-nums monitor-big-num">
                      {infra.cpu.usagePct.toFixed(1)}%
                    </span>
                  </div>
                  <MeterBar pct={infra.cpu.usagePct} />
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
                    {infra.cpu.cores} Cores • Load Avg: {infra.cpu.loadAvg1m} / {infra.cpu.loadAvg5m} / {infra.cpu.loadAvg15m}
                  </div>
                  <div className="subtle-meta truncate" style={{ fontSize: '0.74rem' }} title={infra.cpu.model}>
                    {infra.cpu.model}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="card-header-row">
                    <strong>Memory (RAM)</strong>
                    <span className="tabular-nums monitor-big-num">
                      {infra.memory.effectiveUsedPct.toFixed(1)}%
                    </span>
                  </div>
                  <MeterBar pct={infra.memory.effectiveUsedPct} />
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
                    Host: {formatBytes(infra.memory.hostUsedBytes)} / {formatBytes(infra.memory.hostTotalBytes)} ({infra.memory.hostUsedPct}%)
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem' }}>
                    {infra.memory.cgroupLimitBytes
                      ? `Container Limit: ${formatBytes(infra.memory.cgroupUsedBytes)} / ${formatBytes(infra.memory.cgroupLimitBytes)} • `
                      : ''}
                    Node RSS: {formatBytes(infra.memory.processRssBytes)} (Heap {formatBytes(infra.memory.processHeapUsedBytes)})
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="card-header-row">
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <HardDrive size={14} /> Disk &amp; Storage
                    </strong>
                    <span className="tabular-nums monitor-big-num">
                      {infra.disk.usedPct.toFixed(1)}%
                    </span>
                  </div>
                  <MeterBar pct={infra.disk.usedPct} />
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
                    ใช้ไป {formatBytes(infra.disk.usedBytes)} / {formatBytes(infra.disk.totalBytes)} (ว่าง {formatBytes(infra.disk.freeBytes)})
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem' }}>
                    SQLite: {formatBytes(infra.disk.dbFileBytes)} • WAL: {formatBytes(infra.disk.walFileBytes)} • SHM: {formatBytes(infra.disk.shmFileBytes)}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="card-header-row">
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Network size={14} /> Network I/O
                    </strong>
                    <span className="tabular-nums monitor-big-num" style={{ fontSize: '1.05rem' }}>
                      ↓{infra.network.rxKbps} / ↑{infra.network.txKbps} KB/s
                    </span>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem', marginTop: '6px' }}>
                    รับสะสม (RX): {formatBytes(infra.network.rxBytesTotal)}
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.78rem' }}>
                    ส่งสะสม (TX): {formatBytes(infra.network.txBytesTotal)}
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.74rem', marginTop: '4px' }}>
                    Active IPv4 Interfaces: {infra.network.interfaces.length}
                  </div>
                </div>
              </div>

              {infra.network.interfaces.length > 0 && (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Interface</th>
                        <th>IPv4 Address</th>
                        <th>MAC Address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {infra.network.interfaces.map((iface) => (
                        <tr key={`${iface.name}-${iface.ipv4}`}>
                          <td className="font-mono">{iface.name}</td>
                          <td className="font-mono tabular-nums">{iface.ipv4}</td>
                          <td className="font-mono subtle-meta">{iface.mac}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Layer 2: Docker Containers */}
      {activeLayer === 'containers' && (
        <section className="simple-card section-stack">
          <div className="card-header-row">
            <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Box size={17} />
              คอนเทนเนอร์ของระบบ (Sisaket PM2.5 Stack — Read-Only Socket Proxy)
            </h4>
            {containers?.dockerAvailable && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <StatusBadge tone="success">Running: {containers.summary.running}</StatusBadge>
                <StatusBadge tone={containers.summary.exited > 0 ? 'danger' : 'neutral'}>
                  Exited: {containers.summary.exited}
                </StatusBadge>
                <StatusBadge tone={containers.summary.totalRestarts > 0 ? 'warning' : 'neutral'}>
                  Restarts: {containers.summary.totalRestarts}
                </StatusBadge>
              </div>
            )}
          </div>

          {!containers ? (
            <LoadingSkeleton variant="workspace" message="กำลังตรวจสอบสถานะ Docker Containers..." />
          ) : !containers.dockerAvailable ? (
            <EmptyState
              title="ยังไม่ได้เชื่อมต่อ Docker Engine"
              description={
                containers.reason ||
                'เปิดระบบผ่าน docker compose up -d --build เพื่อให้ docker-socket-proxy รายงานสถานะ Container แบบปลอดภัย'
              }
              actionLabel="ลองตรวจสอบใหม่"
              onAction={onRefreshAll}
            />
          ) : containers.containers.length === 0 ? (
            <EmptyState
              title="ไม่พบ Docker Container"
              description="Docker Socket Proxy เชื่อมต่อได้แล้ว แต่ยังไม่มีรายการ Container"
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Container / Image</th>
                    <th>State / Health</th>
                    <th className="num">Restart Count</th>
                    <th className="num">CPU / RAM</th>
                    <th>Ports</th>
                    <th>Status / Started</th>
                  </tr>
                </thead>
                <tbody>
                  {containers.containers.map((c) => {
                    const stateTone =
                      c.state === 'running'
                        ? c.healthStatus === 'unhealthy'
                          ? 'danger'
                          : 'success'
                        : c.state === 'restarting'
                          ? 'warning'
                          : 'danger'
                    return (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                          <div className="subtle-meta font-mono" style={{ fontSize: '0.75rem' }}>
                            {c.image} ({c.id})
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <StatusBadge tone={stateTone}>{c.state}</StatusBadge>
                            {c.healthStatus !== 'none' && (
                              <StatusBadge
                                tone={
                                  c.healthStatus === 'healthy'
                                    ? 'success'
                                    : c.healthStatus === 'starting'
                                      ? 'info'
                                      : 'danger'
                                }
                              >
                                {c.healthStatus}
                              </StatusBadge>
                            )}
                          </div>
                        </td>
                        <td className="num tabular-nums">
                          <StatusBadge
                            tone={c.restartCount > 0 ? 'warning' : 'neutral'}
                            dot={false}
                          >
                            {c.restartCount} ครั้ง
                          </StatusBadge>
                        </td>
                        <td className="num tabular-nums">
                          <div>{c.cpuPct !== null ? `${c.cpuPct.toFixed(2)}%` : '—'}</div>
                          <div className="subtle-meta" style={{ fontSize: '0.75rem' }}>
                            {c.memUsedBytes !== null
                              ? `${formatBytes(c.memUsedBytes)} (${c.memUsedPct ?? 0}%)`
                              : '—'}
                          </div>
                        </td>
                        <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                          {c.ports.length > 0 ? c.ports.join(', ') : 'internal'}
                        </td>
                        <td className="tabular-nums">
                          <div>{c.statusText}</div>
                          {c.startedAt && (
                            <div className="subtle-meta" style={{ fontSize: '0.74rem' }}>
                              เริ่ม {formatThaiDateTime(c.startedAt)}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Layer 3: Application Telemetry */}
      {activeLayer === 'app' && (
        <section className="simple-card section-stack">
          <div className="card-header-row">
            <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={17} />
              Application HTTP Telemetry (หน้าต่าง {appMetrics?.windowMinutes ?? 15} นาทีล่าสุด)
            </h4>
            {appMetrics && (
              <span className="subtle-meta tabular-nums">
                Process Uptime {formatUptime(appMetrics.uptimeSeconds)} • Event Loop Lag P95:{' '}
                {appMetrics.eventLoopLagMs.p95} ms
              </span>
            )}
          </div>

          {!appMetrics ? (
            <LoadingSkeleton variant="workspace" message="กำลังโหลดข้อมูล Application Metrics..." />
          ) : (
            <>
              <div className="monitor-resource-grid">
                <div className="monitor-resource-box">
                  <div className="subtle-meta">Traffic Rate</div>
                  <div className="monitor-big-num tabular-nums">
                    {appMetrics.traffic.requestsPerMinute} <small>req/min</small>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    ใน {appMetrics.windowMinutes} นาที: {appMetrics.traffic.windowRequests.toLocaleString('th-TH')} • ตั้งแต่เปิด: {appMetrics.traffic.totalSinceBoot.toLocaleString('th-TH')}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">Response Time (Latency)</div>
                  <div className="monitor-big-num tabular-nums">
                    {appMetrics.latencyMs.avg} <small>ms avg</small>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    P50: {appMetrics.latencyMs.p50} ms · P95: {appMetrics.latencyMs.p95} ms · Max: {appMetrics.latencyMs.max} ms
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">Error Rate</div>
                  <div className="monitor-big-num tabular-nums">
                    {appMetrics.traffic.errorRate5xxPct.toFixed(2)}% <small>5xx</small>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    2xx: {appMetrics.traffic.status2xx} · 4xx: {appMetrics.traffic.status4xx} ({appMetrics.traffic.errorRate4xxPct}%) · 5xx: {appMetrics.traffic.status5xx}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">Node.js Event Loop Lag</div>
                  <div className="monitor-big-num tabular-nums">
                    {appMetrics.eventLoopLagMs.mean} <small>ms mean</small>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    P95: {appMetrics.eventLoopLagMs.p95} ms · Max: {appMetrics.eventLoopLagMs.max} ms
                  </div>
                </div>
              </div>

              <div>
                <h5 style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                  สถิติแยกตามกลุ่ม Route
                </h5>
                {appMetrics.routeGroups.length === 0 ? (
                  <EmptyState
                    title="ยังไม่มีทราฟฟิกในหน้าต่างเวลา"
                    description="ข้อมูล Request จะปรากฏทันทีเมื่อมีการใช้งาน API"
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Route Group</th>
                          <th className="num">Requests</th>
                          <th className="num">4xx</th>
                          <th className="num">5xx</th>
                          <th className="num">Avg Latency</th>
                          <th className="num">P95 Latency</th>
                        </tr>
                      </thead>
                      <tbody>
                        {appMetrics.routeGroups.map((g) => (
                          <tr key={g.group}>
                            <td className="font-mono">{g.group}</td>
                            <td className="num tabular-nums">{g.requests.toLocaleString('th-TH')}</td>
                            <td className="num tabular-nums">{g.errors4xx}</td>
                            <td className="num tabular-nums">
                              <StatusBadge tone={g.errors5xx > 0 ? 'danger' : 'neutral'} dot={false}>
                                {g.errors5xx}
                              </StatusBadge>
                            </td>
                            <td className="num tabular-nums">{g.avgLatencyMs} ms</td>
                            <td className="num tabular-nums">{g.p95LatencyMs} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {appMetrics.recentIssues.length > 0 && (
                <div>
                  <h5 style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                    รายการ Error (4xx/5xx) หรือตอบสนองช้า (≥ 500 ms) ล่าสุด
                  </h5>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>เวลา</th>
                          <th>Method / Path</th>
                          <th className="num">HTTP Status</th>
                          <th className="num">Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {appMetrics.recentIssues.map((ev, idx) => (
                          <tr key={`${ev.timestamp}-${idx}`}>
                            <td className="tabular-nums">{formatThaiDateTime(ev.timestamp)}</td>
                            <td className="font-mono" style={{ fontSize: '0.8rem' }}>
                              <strong>{ev.method}</strong> {ev.path}
                            </td>
                            <td className="num tabular-nums">
                              <StatusBadge
                                tone={ev.statusCode >= 500 ? 'danger' : ev.statusCode >= 400 ? 'warning' : 'info'}
                                dot={false}
                              >
                                {ev.statusCode}
                              </StatusBadge>
                            </td>
                            <td className="num tabular-nums">{ev.durationMs} ms</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Layer 4: Database & External Dependencies */}
      {activeLayer === 'deps' && (
        <div className="section-stack">
          <section className="simple-card section-stack">
            <div className="card-header-row">
              <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Database size={17} />
                SQLite Database Health
              </h4>
              {dependencies && (
                <StatusBadge tone={healthBadgeProps(dependencies.database.status).tone}>
                  {dependencies.database.journalMode} • {dependencies.database.probeLatencyMs.toFixed(2)} ms
                </StatusBadge>
              )}
            </div>

            {!dependencies ? (
              <LoadingSkeleton variant="workspace" message="กำลังตรวจสุขภาพฐานข้อมูล..." />
            ) : (
              <div className="monitor-resource-grid">
                <div className="monitor-resource-box">
                  <div className="subtle-meta">ขนาดฐานข้อมูลหลัก</div>
                  <div className="monitor-big-num tabular-nums">
                    {formatBytes(dependencies.database.dbBytes)}
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    WAL: {formatBytes(dependencies.database.walBytes)} • Pages: {dependencies.database.pageCount.toLocaleString('th-TH')}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">ข้อมูล PM2.5 สะสม</div>
                  <div className="monitor-big-num tabular-nums">
                    {dependencies.database.tableCounts.pm25Snapshots.toLocaleString('th-TH')} <small>แถว</small>
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    ล่าสุด: {formatThaiDateTime(dependencies.database.freshness.latestGistdaAt)}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">ลม &amp; จุดความร้อน</div>
                  <div className="monitor-big-num tabular-nums">
                    {dependencies.database.tableCounts.windSnapshots.toLocaleString('th-TH')} /{' '}
                    {dependencies.database.tableCounts.hotspotEvents.toLocaleString('th-TH')}
                  </div>
                  <div className="subtle-meta tabular-nums" style={{ fontSize: '0.76rem' }}>
                    ลมล่าสุด: {formatThaiDateTime(dependencies.database.freshness.latestWindAt)}
                  </div>
                </div>

                <div className="monitor-resource-box">
                  <div className="subtle-meta">ผู้ใช้ / แจ้งเตือน / Metrics</div>
                  <div className="monitor-big-num tabular-nums">
                    {dependencies.database.tableCounts.users} /{' '}
                    {dependencies.database.tableCounts.alertLogs} /{' '}
                    {dependencies.database.tableCounts.appMetricsSnapshots}
                  </div>
                  <div className="subtle-meta" style={{ fontSize: '0.76rem' }}>
                    Users • Alerts • App History
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="simple-card section-stack">
            <div className="card-header-row">
              <div>
                <h4 className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Globe size={17} />
                  External Services (API • DNS • SSL/TLS Certificate • Third-Party)
                </h4>
                <p className="subtle-meta" style={{ margin: '2px 0 0', fontSize: '0.78rem' }}>
                  ตรวจสอบปลายทางจริงที่ระบบใช้งาน (Allowlist เท่านั้น และ Mask API Key อัตโนมัติ)
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onProbeDependencies}
                disabled={probingDeps}
              >
                <ShieldCheck size={14} className={probingDeps ? 'spin' : ''} />
                {probingDeps ? 'กำลังทดสอบ...' : 'ทดสอบปลายทางทั้งหมด'}
              </button>
            </div>

            {!dependencies ? (
              <LoadingSkeleton variant="workspace" message="กำลังทดสอบ DNS, SSL และ API ภายนอก..." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>บริการภายนอก</th>
                      <th>สถานะ</th>
                      <th>DNS Lookup</th>
                      <th>SSL / TLS Certificate</th>
                      <th>HTTP API Response</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dependencies.externalServices.map((svc) => {
                      const badge = healthBadgeProps(svc.status)
                      return (
                        <tr key={svc.id}>
                          <td>
                            <strong>{svc.name}</strong>
                            <div className="subtle-meta font-mono" style={{ fontSize: '0.73rem' }}>
                              {svc.targetUrlMasked}
                            </div>
                          </td>
                          <td>
                            <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                          </td>
                          <td className="tabular-nums">
                            {svc.dns.ok ? (
                              <>
                                <span style={{ color: 'var(--status-success)', fontWeight: 700 }}>
                                  OK ({svc.dns.latencyMs} ms)
                                </span>
                                <div className="subtle-meta font-mono" style={{ fontSize: '0.73rem' }}>
                                  {svc.dns.resolvedIp}
                                </div>
                              </>
                            ) : (
                              <span style={{ color: 'var(--status-danger)' }}>
                                {svc.dns.error || 'Failed'}
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums">
                            {svc.ssl.valid ? (
                              <>
                                <span
                                  style={{
                                    color:
                                      svc.ssl.daysRemaining !== null && svc.ssl.daysRemaining <= 14
                                        ? 'var(--status-warning)'
                                        : 'var(--status-success)',
                                    fontWeight: 700,
                                  }}
                                >
                                  Valid ({svc.ssl.daysRemaining ?? '—'} วัน)
                                </span>
                                <div className="subtle-meta" style={{ fontSize: '0.73rem' }}>
                                  {svc.ssl.issuer}
                                </div>
                              </>
                            ) : (
                              <span style={{ color: 'var(--status-danger)', fontSize: '0.78rem' }}>
                                {svc.ssl.error || 'Invalid TLS'}
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums">
                            {!svc.configured ? (
                              <StatusBadge tone="warning" dot={false}>
                                ยังไม่ใส่ API Key
                              </StatusBadge>
                            ) : svc.http.ok ? (
                              <span style={{ color: 'var(--status-success)', fontWeight: 700 }}>
                                HTTP {svc.http.statusCode} ({svc.http.latencyMs} ms)
                              </span>
                            ) : (
                              <span style={{ color: 'var(--status-danger)', fontWeight: 700 }}>
                                {svc.http.error || `HTTP ${svc.http.statusCode ?? 'Err'}`}
                              </span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
