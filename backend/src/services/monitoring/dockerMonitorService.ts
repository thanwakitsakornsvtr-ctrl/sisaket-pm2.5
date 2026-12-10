import os from 'node:os'
import { SERVER_ENV } from '../../config/env.js'
import type {
  ContainersMetrics,
  DockerContainerInfo,
  MonitorHealthStatus,
} from './types.js'

export interface DockerListEntry {
  Id: string
  Names?: string[]
  Image?: string
  State?: string
  Status?: string
  Created?: number
  Labels?: Record<string, string>
  Ports?: Array<{
    PrivatePort?: number
    PublicPort?: number
    Type?: string
  }>
}

interface DockerInspectEntry {
  RestartCount?: number
  State?: {
    Status?: string
    StartedAt?: string
    FinishedAt?: string
    ExitCode?: number
    Health?: { Status?: string }
  }
}

interface DockerStatsEntry {
  cpu_stats?: {
    cpu_usage?: { total_usage?: number; percpu_usage?: number[] }
    system_cpu_usage?: number
    online_cpus?: number
  }
  precpu_stats?: {
    cpu_usage?: { total_usage?: number }
    system_cpu_usage?: number
  }
  memory_stats?: {
    usage?: number
    limit?: number
    stats?: { cache?: number; inactive_file?: number }
  }
}

const CACHE_TTL_MS = 20_000
const STALE_REVALIDATE_MS = 60_000
const DEFAULT_COMPOSE_PROJECT = 'sisaket-pm25-sim'
let cachedResult: { fetchedAt: number; payload: ContainersMetrics } | null = null
let inflightContainers: Promise<ContainersMetrics> | null = null

export function filterOwnProjectContainers(
  list: DockerListEntry[],
  currentHostname = os.hostname()
): DockerListEntry[] {
  const self = list.find((entry) => {
    if (currentHostname && entry.Id.startsWith(currentHostname)) return true
    return (entry.Names ?? []).some(
      (n) => n.replace(/^\//, '') === 'sisaket-pm25-backend'
    )
  })
  const project =
    self?.Labels?.['com.docker.compose.project'] || DEFAULT_COMPOSE_PROJECT

  return list.filter((entry) => {
    const labelProject = entry.Labels?.['com.docker.compose.project']
    if (labelProject) {
      return labelProject === project
    }
    return (entry.Names ?? []).some((n) =>
      n.replace(/^\//, '').startsWith('sisaket-')
    )
  })
}

async function fetchProxyJson<T>(
  baseUrl: string,
  path: string,
  timeoutMs = 3500
): Promise<T> {
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`
  const res = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) {
    throw new Error(`Docker proxy HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

function calcDockerCpuPct(stats: DockerStatsEntry | null): number | null {
  if (!stats?.cpu_stats || !stats?.precpu_stats) return null
  const cpuDelta =
    (stats.cpu_stats.cpu_usage?.total_usage ?? 0) -
    (stats.precpu_stats.cpu_usage?.total_usage ?? 0)
  const sysDelta =
    (stats.cpu_stats.system_cpu_usage ?? 0) -
    (stats.precpu_stats.system_cpu_usage ?? 0)
  const cpuCount =
    stats.cpu_stats.online_cpus ??
    stats.cpu_stats.cpu_usage?.percpu_usage?.length ??
    1
  if (sysDelta <= 0 || cpuDelta < 0) return null
  return Number(((cpuDelta / sysDelta) * cpuCount * 100).toFixed(2))
}

function calcDockerMem(stats: DockerStatsEntry | null): {
  usedBytes: number | null
  limitBytes: number | null
  usedPct: number | null
} {
  const usage = stats?.memory_stats?.usage
  const limit = stats?.memory_stats?.limit
  if (typeof usage !== 'number' || typeof limit !== 'number' || limit <= 0) {
    return { usedBytes: null, limitBytes: null, usedPct: null }
  }
  const cache =
    stats?.memory_stats?.stats?.inactive_file ??
    stats?.memory_stats?.stats?.cache ??
    0
  const workingSet = Math.max(0, usage - cache)
  return {
    usedBytes: workingSet,
    limitBytes: limit,
    usedPct: Number(((workingSet / limit) * 100).toFixed(1)),
  }
}

export async function getContainersMetrics(
  forceRefresh = false
): Promise<ContainersMetrics> {
  const proxyUrl = SERVER_ENV.dockerProxyUrl
  if (!proxyUrl) {
    return {
      status: 'unavailable',
      collectedAt: new Date().toISOString(),
      dockerAvailable: false,
      proxyConfigured: false,
      reason:
        'ไม่ได้กำหนด DOCKER_PROXY_URL (ระบบกำลังรันอยู่นอก Docker Compose หรือไม่ได้เปิด Socket Proxy)',
      summary: {
        total: 0,
        running: 0,
        exited: 0,
        restarting: 0,
        unhealthy: 0,
        totalRestarts: 0,
      },
      containers: [],
    }
  }

  const now = Date.now()
  if (!forceRefresh && cachedResult) {
    const ageMs = now - cachedResult.fetchedAt
    if (ageMs < CACHE_TTL_MS) {
      return cachedResult.payload
    }
    if (ageMs < STALE_REVALIDATE_MS) {
      if (!inflightContainers) {
        void getContainersMetrics(true)
      }
      return cachedResult.payload
    }
  }

  if (inflightContainers) {
    return inflightContainers
  }

  inflightContainers = (async (): Promise<ContainersMetrics> => {
    try {
      const allContainers = await fetchProxyJson<DockerListEntry[]>(
        proxyUrl,
        '/containers/json?all=true',
        3500
      )

      const limited = filterOwnProjectContainers(allContainers).slice(0, 20)
      const containers: DockerContainerInfo[] = []

      const batchSize = 15
      for (let i = 0; i < limited.length; i += batchSize) {
        const batch = limited.slice(i, i + batchSize)
        const enriched = await Promise.all(
          batch.map(async (entry) => {
            const isRunning = entry.State === 'running'
            const [inspect, stats] = await Promise.all([
              fetchProxyJson<DockerInspectEntry>(
                proxyUrl,
                `/containers/${entry.Id}/json`,
                2500
              ).catch(() => null),
              isRunning
                ? fetchProxyJson<DockerStatsEntry>(
                    proxyUrl,
                    `/containers/${entry.Id}/stats?stream=false`,
                    4000
                  ).catch(() => null)
                : Promise.resolve(null),
            ])

            const mem = calcDockerMem(stats)
            const rawName = (entry.Names?.[0] ?? entry.Id.slice(0, 12)).replace(
              /^\//,
              ''
            )
            const ports = Array.from(
              new Set(
                (entry.Ports ?? []).map((p) =>
                  p.PublicPort
                    ? `${p.PublicPort}→${p.PrivatePort}/${p.Type ?? 'tcp'}`
                    : `${p.PrivatePort}/${p.Type ?? 'tcp'}`
                )
              )
            )

            return {
              id: entry.Id.slice(0, 12),
              name: rawName,
              image: entry.Image ?? '-',
              state: inspect?.State?.Status ?? entry.State ?? 'unknown',
              statusText: entry.Status ?? '-',
              healthStatus: inspect?.State?.Health?.Status ?? 'none',
              restartCount: inspect?.RestartCount ?? 0,
              createdAt: entry.Created
                ? new Date(entry.Created * 1000).toISOString()
                : '',
              startedAt: inspect?.State?.StartedAt ?? null,
              finishedAt: inspect?.State?.FinishedAt ?? null,
              exitCode: inspect?.State?.ExitCode ?? null,
              cpuPct: calcDockerCpuPct(stats),
              memUsedBytes: mem.usedBytes,
              memLimitBytes: mem.limitBytes,
              memUsedPct: mem.usedPct,
              ports,
            } satisfies DockerContainerInfo
          })
        )
        containers.push(...enriched)
      }

      containers.sort((a, b) => a.name.localeCompare(b.name))

      const running = containers.filter((c) => c.state === 'running').length
      const exited = containers.filter(
        (c) => c.state === 'exited' || c.state === 'dead'
      ).length
      const restarting = containers.filter(
        (c) => c.state === 'restarting'
      ).length
      const unhealthy = containers.filter(
        (c) => c.healthStatus === 'unhealthy'
      ).length
      const totalRestarts = containers.reduce((s, c) => s + c.restartCount, 0)

      let status: MonitorHealthStatus = 'healthy'
      if (exited > 0 || unhealthy > 0 || restarting > 0) {
        status = 'critical'
      } else if (totalRestarts > 0) {
        status = 'warning'
      }

      const payload: ContainersMetrics = {
        status,
        collectedAt: new Date().toISOString(),
        dockerAvailable: true,
        proxyConfigured: true,
        summary: {
          total: containers.length,
          running,
          exited,
          restarting,
          unhealthy,
          totalRestarts,
        },
        containers,
      }

      cachedResult = { fetchedAt: Date.now(), payload }
      return payload
    } catch (err) {
      return {
        status: 'unavailable',
        collectedAt: new Date().toISOString(),
        dockerAvailable: false,
        proxyConfigured: true,
        reason:
          err instanceof Error
            ? `ไม่สามารถเชื่อมต่อ Docker Socket Proxy ได้ (${err.message})`
            : 'ไม่สามารถเชื่อมต่อ Docker Socket Proxy ได้',
        summary: {
          total: 0,
          running: 0,
          exited: 0,
          restarting: 0,
          unhealthy: 0,
          totalRestarts: 0,
        },
        containers: [],
      }
    } finally {
      inflightContainers = null
    }
  })()

  return inflightContainers
}
