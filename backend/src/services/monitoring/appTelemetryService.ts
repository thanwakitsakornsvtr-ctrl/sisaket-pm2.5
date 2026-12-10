import type { NextFunction, Request, Response } from 'express'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { getDb } from '../../db/database.js'
import { getInfrastructureMetrics } from './infraMonitorService.js'
import type {
  AppMetricsHistoryPoint,
  ApplicationMetrics,
  MonitorHealthStatus,
} from './types.js'

interface TelemetryEvent {
  ts: number
  method: string
  routeGroup: string
  path: string
  statusCode: number
  durationMs: number
}

const WINDOW_MINUTES = 15
const WINDOW_MS = WINDOW_MINUTES * 60 * 1000
const MAX_EVENTS = 5000

const bootTimeMs = Date.now()
const recentEvents: TelemetryEvent[] = []
let totalSinceBoot = 0
let boot2xx = 0
let boot3xx = 0
let boot4xx = 0
let boot5xx = 0

const loopMonitor = monitorEventLoopDelay({ resolution: 20 })
loopMonitor.enable()

function resolveRouteGroup(rawPath: string): string {
  if (rawPath.startsWith('/api/public')) return '/api/public'
  if (rawPath.startsWith('/api/agency')) return '/api/agency'
  if (rawPath.startsWith('/api/admin')) return '/api/admin'
  if (rawPath.startsWith('/api/auth')) return '/api/auth'
  if (rawPath.startsWith('/api/health')) return '/api/health'
  return '/other'
}

function sanitizePath(rawPath: string): string {
  const qIdx = rawPath.indexOf('?')
  return qIdx === -1 ? rawPath : rawPath.slice(0, qIdx)
}

function pruneOldEvents(nowMs: number) {
  const cutoff = nowMs - WINDOW_MS
  while (recentEvents.length > 0 && recentEvents[0].ts < cutoff) {
    recentEvents.shift()
  }
  if (recentEvents.length > MAX_EVENTS) {
    recentEvents.splice(0, recentEvents.length - MAX_EVENTS)
  }
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  )
  return Number(sorted[idx].toFixed(2))
}

export function recordTelemetryEvent(ev: TelemetryEvent) {
  totalSinceBoot += 1
  if (ev.statusCode >= 500) boot5xx += 1
  else if (ev.statusCode >= 400) boot4xx += 1
  else if (ev.statusCode >= 300) boot3xx += 1
  else boot2xx += 1

  recentEvents.push(ev)
  pruneOldEvents(ev.ts)
}

export function isTelemetryObservedPath(cleanPath: string): boolean {
  return (
    !cleanPath.startsWith('/api/admin/monitoring') &&
    !cleanPath.startsWith('/api/health')
  )
}

export function appTelemetryMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const cleanPath = sanitizePath(req.originalUrl || req.url)
  if (!isTelemetryObservedPath(cleanPath)) {
    next()
    return
  }

  const startNs = process.hrtime.bigint()

  res.on('finish', () => {
    const durationMs = Number(
      (Number(process.hrtime.bigint() - startNs) / 1_000_000).toFixed(2)
    )
    recordTelemetryEvent({
      ts: Date.now(),
      method: req.method,
      routeGroup: resolveRouteGroup(cleanPath),
      path: cleanPath,
      statusCode: res.statusCode,
      durationMs,
    })
  })

  next()
}

export function getApplicationMetrics(): ApplicationMetrics {
  const now = Date.now()
  pruneOldEvents(now)

  const count = recentEvents.length
  let s2 = 0
  let s3 = 0
  let s4 = 0
  let s5 = 0
  let sumDur = 0
  const durations: number[] = []
  const groupMap = new Map<
    string,
    { durations: number[]; errors5xx: number; errors4xx: number }
  >()

  for (const ev of recentEvents) {
    if (ev.statusCode >= 500) s5 += 1
    else if (ev.statusCode >= 400) s4 += 1
    else if (ev.statusCode >= 300) s3 += 1
    else s2 += 1

    sumDur += ev.durationMs
    durations.push(ev.durationMs)

    let grp = groupMap.get(ev.routeGroup)
    if (!grp) {
      grp = { durations: [], errors5xx: 0, errors4xx: 0 }
      groupMap.set(ev.routeGroup, grp)
    }
    grp.durations.push(ev.durationMs)
    if (ev.statusCode >= 500) grp.errors5xx += 1
    else if (ev.statusCode >= 400) grp.errors4xx += 1
  }

  durations.sort((a, b) => a - b)

  const avgMs = count > 0 ? Number((sumDur / count).toFixed(2)) : 0
  const p50 = percentile(durations, 50)
  const p95 = percentile(durations, 95)
  const p99 = percentile(durations, 99)
  const maxMs = durations.length > 0 ? durations[durations.length - 1] : 0

  const errorRate5xxPct =
    count > 0 ? Number(((s5 / count) * 100).toFixed(2)) : 0
  const errorRate4xxPct =
    count > 0 ? Number(((s4 / count) * 100).toFixed(2)) : 0

  const elapsedMin = Math.max(
    1 / 6,
    Math.min(WINDOW_MINUTES, (now - bootTimeMs) / 60_000)
  )
  const rpm = Number((count / elapsedMin).toFixed(1))

  const routeGroups = Array.from(groupMap.entries())
    .map(([group, g]) => {
      const sorted = [...g.durations].sort((a, b) => a - b)
      const gAvg =
        sorted.length > 0
          ? Number(
              (sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(2)
            )
          : 0
      return {
        group,
        requests: sorted.length,
        errors5xx: g.errors5xx,
        errors4xx: g.errors4xx,
        avgLatencyMs: gAvg,
        p95LatencyMs: percentile(sorted, 95),
      }
    })
    .sort((a, b) => b.requests - a.requests)

  const recentIssues = recentEvents
    .filter((ev) => ev.statusCode >= 400 || ev.durationMs >= 500)
    .slice(-20)
    .reverse()
    .map((ev) => ({
      timestamp: new Date(ev.ts).toISOString(),
      method: ev.method,
      path: ev.path,
      statusCode: ev.statusCode,
      durationMs: ev.durationMs,
    }))

  const lagMean = Number((loopMonitor.mean / 1_000_000).toFixed(2))
  const lagP95 = Number((loopMonitor.percentile(95) / 1_000_000).toFixed(2))
  const lagMax = Number((loopMonitor.max / 1_000_000).toFixed(2))

  let history: AppMetricsHistoryPoint[] = []
  try {
    const db = getDb()
    history = (
      db
        .prepare(
          `SELECT recorded_at, total_requests, error_requests, error_rate_pct, avg_latency_ms, p95_latency_ms, event_loop_lag_ms, cpu_pct, ram_used_pct
           FROM app_metrics_snapshots
           ORDER BY recorded_at DESC
           LIMIT 24`
        )
        .all() as unknown as AppMetricsHistoryPoint[]
    ).reverse()
  } catch {
    // ignore if db unavailable
  }

  let status: MonitorHealthStatus = 'healthy'
  if (errorRate5xxPct >= 5 || p95 >= 2000 || lagP95 >= 250) {
    status = 'critical'
  } else if (errorRate5xxPct >= 1 || p95 >= 800 || lagP95 >= 100) {
    status = 'warning'
  }

  return {
    status,
    collectedAt: new Date().toISOString(),
    uptimeSeconds: Math.floor((now - bootTimeMs) / 1000),
    windowMinutes: WINDOW_MINUTES,
    eventLoopLagMs: {
      mean: Number.isFinite(lagMean) ? lagMean : 0,
      p95: Number.isFinite(lagP95) ? lagP95 : 0,
      max: Number.isFinite(lagMax) ? lagMax : 0,
    },
    traffic: {
      totalSinceBoot,
      windowRequests: count,
      requestsPerMinute: rpm,
      status2xx: count > 0 ? s2 : boot2xx,
      status3xx: count > 0 ? s3 : boot3xx,
      status4xx: count > 0 ? s4 : boot4xx,
      status5xx: count > 0 ? s5 : boot5xx,
      errorRate5xxPct,
      errorRate4xxPct,
    },
    latencyMs: {
      avg: avgMs,
      p50,
      p95,
      p99,
      max: maxMs,
    },
    routeGroups,
    recentIssues,
    history,
  }
}

export function persistAppMetricsSnapshot() {
  try {
    const app = getApplicationMetrics()
    const infra = getInfrastructureMetrics()
    const db = getDb()
    db.prepare(
      `INSERT INTO app_metrics_snapshots
        (recorded_at, total_requests, error_requests, error_rate_pct, avg_latency_ms, p95_latency_ms, event_loop_lag_ms, cpu_pct, ram_used_pct)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      new Date().toISOString(),
      app.traffic.windowRequests,
      app.traffic.status5xx,
      app.traffic.errorRate5xxPct,
      app.latencyMs.avg,
      app.latencyMs.p95,
      app.eventLoopLagMs.p95,
      infra.cpu.usagePct,
      infra.memory.effectiveUsedPct
    )
    // Retain latest 7 days of 5-min snapshots (~2,016 rows max)
    db.prepare(
      `DELETE FROM app_metrics_snapshots WHERE recorded_at < datetime('now', '-7 days')`
    ).run()
  } catch (err) {
    console.warn('persistAppMetricsSnapshot warning:', err)
  }
}
