import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import {
  isTelemetryObservedPath,
  percentile,
} from '../src/services/monitoring/appTelemetryService.js'
import { getInfrastructureMetrics } from '../src/services/monitoring/infraMonitorService.js'
import {
  filterOwnProjectContainers,
  getContainersMetrics,
} from '../src/services/monitoring/dockerMonitorService.js'
import { getDatabaseHealth } from '../src/services/monitoring/dependencyMonitorService.js'
import { closeDb } from '../src/db/database.js'

after(() => {
  closeDb()
})

test('percentile computes quantile values accurately on sorted latency arrays', () => {
  assert.equal(percentile([], 95), 0)
  assert.equal(percentile([42], 95), 42)
  const sorted = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
  assert.equal(percentile(sorted, 50), 50)
  assert.equal(percentile(sorted, 95), 100)
  assert.equal(percentile(sorted, 99), 100)
})

test('getInfrastructureMetrics returns CPU, memory, disk, and network interface telemetry', () => {
  const infra = getInfrastructureMetrics()
  assert.ok(['healthy', 'warning', 'critical'].includes(infra.status))
  assert.ok(infra.cpu.cores >= 1)
  assert.ok(infra.memory.hostTotalBytes > 0)
  assert.ok(infra.memory.processRssBytes > 0)
  assert.ok(infra.memory.effectiveUsedPct >= 0 && infra.memory.effectiveUsedPct <= 100)
  assert.ok(Array.isArray(infra.network.interfaces))
})

test('getContainersMetrics returns unavailable status cleanly when DOCKER_PROXY_URL is unset', async () => {
  const prevProxy = process.env.DOCKER_PROXY_URL
  try {
    delete process.env.DOCKER_PROXY_URL
    const result = await getContainersMetrics(true)
    assert.equal(result.dockerAvailable, false)
    assert.equal(result.status, 'unavailable')
    assert.deepEqual(result.containers, [])
  } finally {
    if (prevProxy !== undefined) {
      process.env.DOCKER_PROXY_URL = prevProxy
    }
  }
})

test('getDatabaseHealth verifies SQLite WAL connectivity and table counts', () => {
  const dbHealth = getDatabaseHealth()
  assert.ok(['healthy', 'warning', 'critical'].includes(dbHealth.status))
  assert.ok(dbHealth.probeLatencyMs >= 0)
  assert.ok(dbHealth.pageCount >= 1)
  assert.ok(dbHealth.tableCounts.users >= 0)
  assert.ok(dbHealth.tableCounts.appMetricsSnapshots >= 0)
})

test('filterOwnProjectContainers restricts list strictly to current project containers', () => {
  const sample = [
    {
      Id: 'aaa111222333',
      Names: ['/sisaket-pm25-backend'],
      Labels: { 'com.docker.compose.project': 'sisaket-pm25-sim' },
    },
    {
      Id: 'bbb111222333',
      Names: ['/sisaket-pm25-frontend'],
      Labels: { 'com.docker.compose.project': 'sisaket-pm25-sim' },
    },
    {
      Id: 'ccc111222333',
      Names: ['/sisaket-docker-proxy'],
      Labels: { 'com.docker.compose.project': 'sisaket-pm25-sim' },
    },
    {
      Id: 'ddd111222333',
      Names: ['/unrelated-postgres'],
      Labels: { 'com.docker.compose.project': 'other-stack' },
    },
  ]
  const filtered = filterOwnProjectContainers(sample, 'aaa111222')
  assert.equal(filtered.length, 3)
  assert.deepEqual(
    filtered.map((c) => c.Names?.[0]),
    ['/sisaket-pm25-backend', '/sisaket-pm25-frontend', '/sisaket-docker-proxy']
  )
})

test('isTelemetryObservedPath excludes internal monitoring and healthcheck endpoints', () => {
  assert.equal(isTelemetryObservedPath('/api/public/pm25'), true)
  assert.equal(isTelemetryObservedPath('/api/agency/dashboard'), true)
  assert.equal(isTelemetryObservedPath('/api/admin/users'), true)
  assert.equal(isTelemetryObservedPath('/api/admin/monitoring/overview'), false)
  assert.equal(isTelemetryObservedPath('/api/admin/monitoring/containers'), false)
  assert.equal(isTelemetryObservedPath('/api/health'), false)
})
