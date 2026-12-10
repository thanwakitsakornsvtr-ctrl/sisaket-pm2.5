import { getApplicationMetrics } from './appTelemetryService.js'
import { getContainersMetrics } from './dockerMonitorService.js'
import { getDependenciesMetrics } from './dependencyMonitorService.js'
import { getInfrastructureMetrics } from './infraMonitorService.js'
import type { MonitorHealthStatus, MonitoringOverview } from './types.js'

function worstStatus(statuses: MonitorHealthStatus[]): MonitorHealthStatus {
  if (statuses.includes('critical')) return 'critical'
  if (statuses.includes('warning')) return 'warning'
  if (statuses.every((s) => s === 'unavailable')) return 'unavailable'
  return 'healthy'
}

export async function getMonitoringOverview(): Promise<MonitoringOverview> {
  const infra = getInfrastructureMetrics()
  const app = getApplicationMetrics()
  const [containers, deps] = await Promise.all([
    getContainersMetrics(false),
    getDependenciesMetrics(false),
  ])

  const sslDays = deps.externalServices
    .map((s) => s.ssl.daysRemaining)
    .filter((d): d is number => d !== null && Number.isFinite(d))
  const minSslDaysRemaining = sslDays.length > 0 ? Math.min(...sslDays) : null

  return {
    overallStatus: worstStatus([
      infra.status,
      containers.status === 'unavailable' ? 'healthy' : containers.status,
      app.status,
      deps.status,
    ]),
    collectedAt: new Date().toISOString(),
    infrastructure: {
      status: infra.status,
      cpuPct: infra.cpu.usagePct,
      ramPct: infra.memory.effectiveUsedPct,
      diskPct: infra.disk.usedPct,
      rxKbps: infra.network.rxKbps,
      txKbps: infra.network.txKbps,
    },
    containers: {
      status: containers.status,
      dockerAvailable: containers.dockerAvailable,
      running: containers.summary.running,
      total: containers.summary.total,
      exited: containers.summary.exited,
      totalRestarts: containers.summary.totalRestarts,
    },
    application: {
      status: app.status,
      rpm: app.traffic.requestsPerMinute,
      avgLatencyMs: app.latencyMs.avg,
      p95LatencyMs: app.latencyMs.p95,
      errorRate5xxPct: app.traffic.errorRate5xxPct,
      uptimeSeconds: app.uptimeSeconds,
    },
    dependencies: {
      status: deps.status,
      dbLatencyMs: deps.database.probeLatencyMs,
      dbBytes: deps.database.dbBytes,
      externalHealthy: deps.externalSummary.healthy,
      externalTotal: deps.externalSummary.total,
      minSslDaysRemaining,
    },
  }
}
