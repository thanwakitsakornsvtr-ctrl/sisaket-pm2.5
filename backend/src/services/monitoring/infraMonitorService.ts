import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SERVER_ENV } from '../../config/env.js'
import type { InfrastructureMetrics, MonitorHealthStatus } from './types.js'

interface CpuTotals {
  idle: number
  total: number
}

interface NetSample {
  ts: number
  rxBytes: number
  txBytes: number
}

let prevCpuTotals: CpuTotals | null = null
let prevNetSample: NetSample | null = null

function readCpuTotals(): CpuTotals {
  const cpus = os.cpus()
  let idle = 0
  let total = 0
  for (const c of cpus) {
    idle += c.times.idle
    total +=
      c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq
  }
  return { idle, total }
}

function measureCpuPct(): number {
  const current = readCpuTotals()
  if (!prevCpuTotals) {
    prevCpuTotals = current
    const load1 = os.loadavg()[0] ?? 0
    const cores = Math.max(1, os.cpus().length)
    return Number(Math.min(100, Math.max(0, (load1 / cores) * 100)).toFixed(1))
  }

  const totalDelta = current.total - prevCpuTotals.total
  const idleDelta = current.idle - prevCpuTotals.idle
  prevCpuTotals = current

  if (totalDelta <= 0) {
    const load1 = os.loadavg()[0] ?? 0
    const cores = Math.max(1, os.cpus().length)
    return Number(Math.min(100, Math.max(0, (load1 / cores) * 100)).toFixed(1))
  }

  const pct = ((totalDelta - idleDelta) / totalDelta) * 100
  return Number(Math.min(100, Math.max(0, pct)).toFixed(1))
}

function readCgroupMemory(): {
  limitBytes: number | null
  usedBytes: number | null
  usedPct: number | null
} {
  try {
    // Linux cgroup v2
    const curRaw = fs
      .readFileSync('/sys/fs/cgroup/memory.current', 'utf8')
      .trim()
    const maxRaw = fs.readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim()
    const used = Number(curRaw)
    const limit = maxRaw === 'max' ? null : Number(maxRaw)
    if (
      Number.isFinite(used) &&
      limit !== null &&
      Number.isFinite(limit) &&
      limit > 0
    ) {
      return {
        limitBytes: limit,
        usedBytes: used,
        usedPct: Number(((used / limit) * 100).toFixed(1)),
      }
    }
    if (Number.isFinite(used)) {
      return { limitBytes: null, usedBytes: used, usedPct: null }
    }
  } catch {
    // Fall back to cgroup v1 or non-container host
  }

  try {
    const curRaw = fs
      .readFileSync('/sys/fs/cgroup/memory/memory.usage_in_bytes', 'utf8')
      .trim()
    const maxRaw = fs
      .readFileSync('/sys/fs/cgroup/memory/memory.limit_in_bytes', 'utf8')
      .trim()
    const used = Number(curRaw)
    const limit = Number(maxRaw)
    // Ignore sentinel values (~2^63)
    if (
      Number.isFinite(used) &&
      Number.isFinite(limit) &&
      limit > 0 &&
      limit < os.totalmem() * 2
    ) {
      return {
        limitBytes: limit,
        usedBytes: used,
        usedPct: Number(((used / limit) * 100).toFixed(1)),
      }
    }
  } catch {
    // Not inside cgroup v1
  }

  return { limitBytes: null, usedBytes: null, usedPct: null }
}

function safeFileSize(filePath: string): number {
  try {
    return fs.statSync(filePath).size
  } catch {
    return 0
  }
}

function readNetworkTotals(): {
  rxBytesTotal: number
  txBytesTotal: number
  rxKbps: number
  txKbps: number
} {
  let rxTotal = 0
  let txTotal = 0
  try {
    const raw = fs.readFileSync('/proc/net/dev', 'utf8')
    const lines = raw.split(/\r?\n/).slice(2)
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      const colonIdx = trimmed.indexOf(':')
      if (colonIdx === -1) continue
      const iface = trimmed.slice(0, colonIdx).trim()
      if (iface === 'lo') continue
      const cols = trimmed
        .slice(colonIdx + 1)
        .trim()
        .split(/\s+/)
      const rx = Number(cols[0])
      const tx = Number(cols[8])
      if (Number.isFinite(rx)) rxTotal += rx
      if (Number.isFinite(tx)) txTotal += tx
    }
  } catch {
    // Non-Linux or unavailable /proc/net/dev
  }

  const now = Date.now()
  let rxKbps = 0
  let txKbps = 0
  if (prevNetSample && now > prevNetSample.ts) {
    const dtSec = (now - prevNetSample.ts) / 1000
    const rxDiff = Math.max(0, rxTotal - prevNetSample.rxBytes)
    const txDiff = Math.max(0, txTotal - prevNetSample.txBytes)
    rxKbps = Number((rxDiff / 1024 / dtSec).toFixed(1))
    txKbps = Number((txDiff / 1024 / dtSec).toFixed(1))
  }
  prevNetSample = { ts: now, rxBytes: rxTotal, txBytes: txTotal }

  return { rxBytesTotal: rxTotal, txBytesTotal: txTotal, rxKbps, txKbps }
}

export function getInfrastructureMetrics(): InfrastructureMetrics {
  const cpus = os.cpus()
  const load = os.loadavg()
  const cpuUsagePct = measureCpuPct()

  const hostTotal = os.totalmem()
  const hostFree = os.freemem()
  const hostUsed = Math.max(0, hostTotal - hostFree)
  const hostUsedPct =
    hostTotal > 0 ? Number(((hostUsed / hostTotal) * 100).toFixed(1)) : 0

  const cgroup = readCgroupMemory()
  const effectiveUsedPct = cgroup.usedPct ?? hostUsedPct
  const procMem = process.memoryUsage()

  const dbDir = path.dirname(SERVER_ENV.dbPath)
  let diskTotal = 0
  let diskFree = 0
  try {
    const stat = fs.statfsSync(dbDir)
    diskTotal = stat.blocks * stat.bsize
    diskFree = stat.bavail * stat.bsize
  } catch {
    // fallback if statfs fails
  }
  const diskUsed = Math.max(0, diskTotal - diskFree)
  const diskUsedPct =
    diskTotal > 0 ? Number(((diskUsed / diskTotal) * 100).toFixed(1)) : 0

  const net = readNetworkTotals()
  const rawIfaces = os.networkInterfaces()
  const interfaces: InfrastructureMetrics['network']['interfaces'] = []
  for (const [name, addrs] of Object.entries(rawIfaces)) {
    if (!addrs || name === 'lo') continue
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        interfaces.push({
          name,
          ipv4: addr.address,
          mac: addr.mac,
        })
      }
    }
  }

  let status: MonitorHealthStatus = 'healthy'
  if (cpuUsagePct >= 95 || effectiveUsedPct >= 92 || diskUsedPct >= 92) {
    status = 'critical'
  } else if (cpuUsagePct >= 80 || effectiveUsedPct >= 80 || diskUsedPct >= 82) {
    status = 'warning'
  }

  return {
    status,
    collectedAt: new Date().toISOString(),
    hostname: os.hostname(),
    platform: `${os.type()} ${os.release()}`,
    arch: os.arch(),
    uptimeSeconds: Math.floor(os.uptime()),
    nodeVersion: process.version,
    cpu: {
      cores: cpus.length,
      model: cpus[0]?.model ?? 'Unknown CPU',
      usagePct: cpuUsagePct,
      loadAvg1m: Number((load[0] ?? 0).toFixed(2)),
      loadAvg5m: Number((load[1] ?? 0).toFixed(2)),
      loadAvg15m: Number((load[2] ?? 0).toFixed(2)),
    },
    memory: {
      hostTotalBytes: hostTotal,
      hostUsedBytes: hostUsed,
      hostFreeBytes: hostFree,
      hostUsedPct,
      cgroupLimitBytes: cgroup.limitBytes,
      cgroupUsedBytes: cgroup.usedBytes,
      cgroupUsedPct: cgroup.usedPct,
      effectiveUsedPct,
      processRssBytes: procMem.rss,
      processHeapUsedBytes: procMem.heapUsed,
      processHeapTotalBytes: procMem.heapTotal,
    },
    disk: {
      mountPath: dbDir,
      totalBytes: diskTotal,
      freeBytes: diskFree,
      usedBytes: diskUsed,
      usedPct: diskUsedPct,
      dbFileBytes: safeFileSize(SERVER_ENV.dbPath),
      walFileBytes: safeFileSize(`${SERVER_ENV.dbPath}-wal`),
      shmFileBytes: safeFileSize(`${SERVER_ENV.dbPath}-shm`),
    },
    network: {
      rxBytesTotal: net.rxBytesTotal,
      txBytesTotal: net.txBytesTotal,
      rxKbps: net.rxKbps,
      txKbps: net.txKbps,
      interfaces,
    },
  }
}
