export type MonitorHealthStatus =
  | 'healthy'
  | 'warning'
  | 'critical'
  | 'unavailable'

export interface InfrastructureMetrics {
  status: MonitorHealthStatus
  collectedAt: string
  hostname: string
  platform: string
  arch: string
  uptimeSeconds: number
  nodeVersion: string
  cpu: {
    cores: number
    model: string
    usagePct: number
    loadAvg1m: number
    loadAvg5m: number
    loadAvg15m: number
  }
  memory: {
    hostTotalBytes: number
    hostUsedBytes: number
    hostFreeBytes: number
    hostUsedPct: number
    cgroupLimitBytes: number | null
    cgroupUsedBytes: number | null
    cgroupUsedPct: number | null
    effectiveUsedPct: number
    processRssBytes: number
    processHeapUsedBytes: number
    processHeapTotalBytes: number
  }
  disk: {
    mountPath: string
    totalBytes: number
    freeBytes: number
    usedBytes: number
    usedPct: number
    dbFileBytes: number
    walFileBytes: number
    shmFileBytes: number
  }
  network: {
    rxBytesTotal: number
    txBytesTotal: number
    rxKbps: number
    txKbps: number
    interfaces: Array<{
      name: string
      ipv4: string
      mac: string
    }>
  }
}

export interface DockerContainerInfo {
  id: string
  name: string
  image: string
  state: string
  statusText: string
  healthStatus: string
  restartCount: number
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  exitCode: number | null
  cpuPct: number | null
  memUsedBytes: number | null
  memLimitBytes: number | null
  memUsedPct: number | null
  ports: string[]
}

export interface ContainersMetrics {
  status: MonitorHealthStatus
  collectedAt: string
  dockerAvailable: boolean
  proxyConfigured: boolean
  reason?: string
  summary: {
    total: number
    running: number
    exited: number
    restarting: number
    unhealthy: number
    totalRestarts: number
  }
  containers: DockerContainerInfo[]
}

export interface AppMetricsHistoryPoint {
  recorded_at: string
  total_requests: number
  error_requests: number
  error_rate_pct: number
  avg_latency_ms: number
  p95_latency_ms: number
  event_loop_lag_ms: number
  cpu_pct: number
  ram_used_pct: number
}

export interface ApplicationMetrics {
  status: MonitorHealthStatus
  collectedAt: string
  uptimeSeconds: number
  windowMinutes: number
  eventLoopLagMs: {
    mean: number
    p95: number
    max: number
  }
  traffic: {
    totalSinceBoot: number
    windowRequests: number
    requestsPerMinute: number
    status2xx: number
    status3xx: number
    status4xx: number
    status5xx: number
    errorRate5xxPct: number
    errorRate4xxPct: number
  }
  latencyMs: {
    avg: number
    p50: number
    p95: number
    p99: number
    max: number
  }
  routeGroups: Array<{
    group: string
    requests: number
    errors5xx: number
    errors4xx: number
    avgLatencyMs: number
    p95LatencyMs: number
  }>
  recentIssues: Array<{
    timestamp: string
    method: string
    path: string
    statusCode: number
    durationMs: number
  }>
  history: AppMetricsHistoryPoint[]
}

export interface ExternalServiceProbe {
  id: string
  name: string
  category: 'air-quality' | 'weather' | 'satellite' | 'maps'
  targetUrlMasked: string
  hostname: string
  status: MonitorHealthStatus
  configured: boolean
  dns: {
    ok: boolean
    latencyMs: number | null
    resolvedIp: string | null
    error?: string
  }
  ssl: {
    valid: boolean
    issuer: string | null
    validTo: string | null
    daysRemaining: number | null
    error?: string
  }
  http: {
    ok: boolean
    statusCode: number | null
    latencyMs: number | null
    error?: string
  }
}

export interface DependenciesMetrics {
  status: MonitorHealthStatus
  collectedAt: string
  cached: boolean
  cooldownRemainingSec: number
  database: {
    status: MonitorHealthStatus
    path: string
    journalMode: string
    probeLatencyMs: number
    dbBytes: number
    walBytes: number
    pageCount: number
    pageSize: number
    tableCounts: {
      users: number
      pm25Snapshots: number
      windSnapshots: number
      hotspotEvents: number
      watchlistRules: number
      alertLogs: number
      appMetricsSnapshots: number
    }
    freshness: {
      latestGistdaAt: string | null
      latestWindAt: string | null
      latestHotspotAt: string | null
    }
  }
  externalSummary: {
    total: number
    healthy: number
    warning: number
    critical: number
  }
  externalServices: ExternalServiceProbe[]
}

export interface MonitoringOverview {
  overallStatus: MonitorHealthStatus
  collectedAt: string
  infrastructure: {
    status: MonitorHealthStatus
    cpuPct: number
    ramPct: number
    diskPct: number
    rxKbps: number
    txKbps: number
  }
  containers: {
    status: MonitorHealthStatus
    dockerAvailable: boolean
    running: number
    total: number
    exited: number
    totalRestarts: number
  }
  application: {
    status: MonitorHealthStatus
    rpm: number
    avgLatencyMs: number
    p95LatencyMs: number
    errorRate5xxPct: number
    uptimeSeconds: number
  }
  dependencies: {
    status: MonitorHealthStatus
    dbLatencyMs: number
    dbBytes: number
    externalHealthy: number
    externalTotal: number
    minSslDaysRemaining: number | null
  }
}
