import dns from 'node:dns'
import fs from 'node:fs'
import https from 'node:https'
import tls from 'node:tls'
import { SERVER_ENV } from '../../config/env.js'
import { getDb } from '../../db/database.js'
import type {
  DependenciesMetrics,
  ExternalServiceProbe,
  MonitorHealthStatus,
} from './types.js'

interface ProbeTargetSpec {
  id: string
  name: string
  category: ExternalServiceProbe['category']
  url: string
  maskedUrl: string
  configured: boolean
  method?: 'GET' | 'HEAD'
  useAir4ThaiCa?: boolean
}

const CACHE_TTL_MS = 60_000
const FORCE_COOLDOWN_MS = 15_000

let cachedDeps: { expiresAt: number; lastProbedAt: number; payload: DependenciesMetrics } | null =
  null
let inflightDeps: Promise<DependenciesMetrics> | null = null

function safeFileSize(filePath: string): number {
  try {
    return fs.statSync(filePath).size
  } catch {
    return 0
  }
}

function getAir4ThaiCa(): Buffer | undefined {
  try {
    if (fs.existsSync(SERVER_ENV.air4thai.caPath)) {
      return fs.readFileSync(SERVER_ENV.air4thai.caPath)
    }
  } catch {
    // ignore
  }
  return undefined
}

function buildAllowlistedTargets(): ProbeTargetSpec[] {
  const firmsKey = SERVER_ENV.nasaFirms.mapKey
  const firmsPath = `/api/area/csv/${firmsKey || 'UNCONFIGURED'}/${SERVER_ENV.nasaFirms.source}/${SERVER_ENV.nasaFirms.bbox}/1`
  const firmsMaskedPath = `/api/area/csv/***/${SERVER_ENV.nasaFirms.source}/${SERVER_ENV.nasaFirms.bbox}/1`

  const dustboyKey = SERVER_ENV.cmuccdc.apiKey
  const dustboyUrl = `${SERVER_ENV.cmuccdc.baseUrl}/stations`

  return [
    {
      id: 'gistda-pm25',
      name: 'GISTDA PM2.5 Satellite API',
      category: 'air-quality',
      url: `${SERVER_ENV.gistda.baseUrl}/getPm25byProvince`,
      maskedUrl: `${SERVER_ENV.gistda.baseUrl}/getPm25byProvince`,
      configured: true,
    },
    {
      id: 'air4thai-pcd',
      name: `Air4Thai (กรมควบคุมมลพิษ ${SERVER_ENV.air4thai.stationId})`,
      category: 'air-quality',
      url: `${SERVER_ENV.air4thai.apiUrl}?stationID=${encodeURIComponent(SERVER_ENV.air4thai.stationId)}`,
      maskedUrl: `${SERVER_ENV.air4thai.apiUrl}?stationID=${SERVER_ENV.air4thai.stationId}`,
      configured: true,
      useAir4ThaiCa: true,
    },
    {
      id: 'cmuccdc-dustboy',
      name: 'CMUCCDC DustBoy Network',
      category: 'air-quality',
      url: dustboyUrl,
      maskedUrl: dustboyKey ? `${dustboyUrl} (API key configured)` : dustboyUrl,
      configured: true,
    },
    {
      id: 'open-meteo-aq',
      name: 'Open-Meteo Air Quality & Wind',
      category: 'weather',
      url: `${SERVER_ENV.openMeteo.airQualityBaseUrl}/air-quality?latitude=15.11&longitude=104.33&current=pm2_5`,
      maskedUrl: `${SERVER_ENV.openMeteo.airQualityBaseUrl}/air-quality?latitude=15.11&longitude=104.33`,
      configured: true,
    },
    {
      id: 'nasa-firms',
      name: `NASA FIRMS Hotspots (${SERVER_ENV.nasaFirms.source})`,
      category: 'satellite',
      url: `https://firms.modaps.eosdis.nasa.gov${firmsPath}`,
      maskedUrl: `https://firms.modaps.eosdis.nasa.gov${firmsMaskedPath}`,
      configured: Boolean(firmsKey),
    },
    {
      id: 'osm-tiles',
      name: 'OpenStreetMap Tile Server',
      category: 'maps',
      url: 'https://tile.openstreetmap.org/9/406/235.png',
      maskedUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      configured: true,
      method: 'HEAD',
    },
  ]
}

async function probeDns(hostname: string): Promise<ExternalServiceProbe['dns']> {
  const start = performance.now()
  try {
    const res = await dns.promises.lookup(hostname, { family: 4 })
    return {
      ok: true,
      latencyMs: Number((performance.now() - start).toFixed(1)),
      resolvedIp: res.address,
    }
  } catch (err) {
    return {
      ok: false,
      latencyMs: Number((performance.now() - start).toFixed(1)),
      resolvedIp: null,
      error: err instanceof Error ? err.message : 'DNS lookup failed',
    }
  }
}

function probeSsl(
  hostname: string,
  port: number,
  ca?: Buffer
): Promise<ExternalServiceProbe['ssl']> {
  return new Promise((resolve) => {
    let settled = false
    const done = (val: ExternalServiceProbe['ssl']) => {
      if (settled) return
      settled = true
      resolve(val)
    }

    const socket = tls.connect(
      {
        host: hostname,
        port,
        servername: hostname,
        rejectUnauthorized: true,
        ca: ca ? [...tls.rootCertificates, ca.toString('utf8')] : undefined,
        timeout: 4500,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate()
          const authorized = socket.authorized
          const validTo = cert?.valid_to ? new Date(cert.valid_to) : null
          const daysRemaining =
            validTo && Number.isFinite(validTo.getTime())
              ? Math.floor((validTo.getTime() - Date.now()) / 86_400_000)
              : null
          const rawIssuer =
            cert?.issuer?.O ?? cert?.issuer?.CN ?? 'Unknown Certificate Authority'
          const issuer = Array.isArray(rawIssuer)
            ? rawIssuer.join(', ')
            : String(rawIssuer)
          socket.end()
          done({
            valid: Boolean(authorized && (daysRemaining === null || daysRemaining >= 0)),
            issuer,
            validTo: validTo ? validTo.toISOString() : null,
            daysRemaining,
            error: authorized ? undefined : String(socket.authorizationError || 'Untrusted TLS certificate'),
          })
        } catch (err) {
          socket.destroy()
          done({
            valid: false,
            issuer: null,
            validTo: null,
            daysRemaining: null,
            error: err instanceof Error ? err.message : 'TLS inspection failed',
          })
        }
      }
    )

    socket.on('timeout', () => {
      socket.destroy()
      done({
        valid: false,
        issuer: null,
        validTo: null,
        daysRemaining: null,
        error: 'TLS handshake timeout',
      })
    })

    socket.on('error', (err) => {
      done({
        valid: false,
        issuer: null,
        validTo: null,
        daysRemaining: null,
        error: err.message || 'TLS connection error',
      })
    })
  })
}

function probeHttp(
  urlStr: string,
  method: 'GET' | 'HEAD',
  ca?: Buffer
): Promise<ExternalServiceProbe['http']> {
  return new Promise((resolve) => {
    const start = performance.now()
    let settled = false
    const done = (val: ExternalServiceProbe['http']) => {
      if (settled) return
      settled = true
      resolve(val)
    }

    try {
      const parsed = new URL(urlStr)
      const req = https.request(
        parsed,
        {
          method,
          family: 4,
          timeout: 5000,
          ca: ca ? [...tls.rootCertificates, ca.toString('utf8')] : undefined,
          headers: {
            'User-Agent': 'Sisaket-PM25-Monitor/1.0',
            Accept: 'application/json,text/csv,*/*',
          },
        },
        (res) => {
          // Consume minimal response and close promptly
          res.resume()
          const status = res.statusCode ?? 0
          const latencyMs = Number((performance.now() - start).toFixed(1))
          done({
            ok: status >= 200 && status < 400,
            statusCode: status,
            latencyMs,
            error: status >= 400 ? `HTTP ${status}` : undefined,
          })
        }
      )

      req.on('timeout', () => {
        req.destroy()
        done({
          ok: false,
          statusCode: null,
          latencyMs: Number((performance.now() - start).toFixed(1)),
          error: 'HTTP timeout (5s)',
        })
      })

      req.on('error', (err) => {
        done({
          ok: false,
          statusCode: null,
          latencyMs: Number((performance.now() - start).toFixed(1)),
          error: err.message || 'Network error',
        })
      })

      req.end()
    } catch (err) {
      done({
        ok: false,
        statusCode: null,
        latencyMs: null,
        error: err instanceof Error ? err.message : 'Invalid URL',
      })
    }
  })
}

async function probeSingleTarget(
  target: ProbeTargetSpec,
  air4ThaiCa?: Buffer
): Promise<ExternalServiceProbe> {
  const parsed = new URL(target.url)
  const port = parsed.port ? Number(parsed.port) : 443
  const ca = target.useAir4ThaiCa ? air4ThaiCa : undefined

  const [dnsRes, sslRes, httpRes] = await Promise.all([
    probeDns(parsed.hostname),
    parsed.protocol === 'https:'
      ? probeSsl(parsed.hostname, port, ca)
      : Promise.resolve({
          valid: false,
          issuer: null,
          validTo: null,
          daysRemaining: null,
          error: 'Plain HTTP (non-TLS)',
        }),
    target.configured
      ? probeHttp(target.url, target.method ?? 'GET', ca)
      : Promise.resolve({
          ok: false,
          statusCode: null,
          latencyMs: null,
          error: 'API Key not configured',
        }),
  ])

  let status: MonitorHealthStatus = 'healthy'
  if (!target.configured) {
    status = 'warning'
  } else if (!dnsRes.ok || !httpRes.ok || !sslRes.valid) {
    status = httpRes.ok && sslRes.valid ? 'warning' : 'critical'
  } else if (
    (sslRes.daysRemaining !== null && sslRes.daysRemaining <= 14) ||
    (httpRes.latencyMs !== null && httpRes.latencyMs >= 2500)
  ) {
    status = 'warning'
  }

  return {
    id: target.id,
    name: target.name,
    category: target.category,
    targetUrlMasked: target.maskedUrl,
    hostname: parsed.hostname,
    status,
    configured: target.configured,
    dns: dnsRes,
    ssl: sslRes,
    http: httpRes,
  }
}

export function getDatabaseHealth(): DependenciesMetrics['database'] {
  const db = getDb()
  const t0 = performance.now()
  db.prepare('SELECT 1 as ok').get()
  const probeLatencyMs = Number((performance.now() - t0).toFixed(2))

  const jmRow = db.prepare('PRAGMA journal_mode').get() as
    | { journal_mode?: string }
    | undefined
  const pcRow = db.prepare('PRAGMA page_count').get() as
    | { page_count?: number }
    | undefined
  const psRow = db.prepare('PRAGMA page_size').get() as
    | { page_size?: number }
    | undefined

  const count = (tbl: string) =>
    (db.prepare(`SELECT COUNT(*) as c FROM ${tbl}`).get() as { c: number }).c

  const latestGistda = db
    .prepare(
      `SELECT MAX(recorded_at) as dt FROM pm25_snapshots WHERE source = 'gistda'`
    )
    .get() as { dt: string | null }
  const latestWind = db
    .prepare(`SELECT MAX(recorded_at) as dt FROM wind_snapshots`)
    .get() as { dt: string | null }
  const latestHotspot = db
    .prepare(`SELECT MAX(acq_datetime) as dt FROM hotspot_events`)
    .get() as { dt: string | null }

  const dbBytes = safeFileSize(SERVER_ENV.dbPath)
  const walBytes = safeFileSize(`${SERVER_ENV.dbPath}-wal`)

  let status: MonitorHealthStatus = 'healthy'
  if (probeLatencyMs >= 100 || walBytes >= 64 * 1024 * 1024) {
    status = 'warning'
  }

  return {
    status,
    path: SERVER_ENV.dbPath,
    journalMode: String(jmRow?.journal_mode ?? 'unknown').toUpperCase(),
    probeLatencyMs,
    dbBytes,
    walBytes,
    pageCount: Number(pcRow?.page_count ?? 0),
    pageSize: Number(psRow?.page_size ?? 4096),
    tableCounts: {
      users: count('users'),
      pm25Snapshots: count('pm25_snapshots'),
      windSnapshots: count('wind_snapshots'),
      hotspotEvents: count('hotspot_events'),
      watchlistRules: count('watchlist_rules'),
      alertLogs: count('alert_logs'),
      appMetricsSnapshots: count('app_metrics_snapshots'),
    },
    freshness: {
      latestGistdaAt: latestGistda.dt ?? null,
      latestWindAt: latestWind.dt ?? null,
      latestHotspotAt: latestHotspot.dt ?? null,
    },
  }
}

export async function getDependenciesMetrics(
  forceRefresh = false
): Promise<DependenciesMetrics> {
  const now = Date.now()
  if (cachedDeps) {
    const cooldownElapsed = now - cachedDeps.lastProbedAt
    if (!forceRefresh && cachedDeps.expiresAt > now) {
      return {
        ...cachedDeps.payload,
        database: getDatabaseHealth(),
        cached: true,
        cooldownRemainingSec: Math.max(
          0,
          Math.ceil((FORCE_COOLDOWN_MS - cooldownElapsed) / 1000)
        ),
      }
    }
    if (forceRefresh && cooldownElapsed < FORCE_COOLDOWN_MS) {
      return {
        ...cachedDeps.payload,
        database: getDatabaseHealth(),
        cached: true,
        cooldownRemainingSec: Math.ceil(
          (FORCE_COOLDOWN_MS - cooldownElapsed) / 1000
        ),
      }
    }
  }

  if (inflightDeps) {
    return inflightDeps
  }

  inflightDeps = (async (): Promise<DependenciesMetrics> => {
    try {
      const targets = buildAllowlistedTargets()
      const air4ThaiCa = getAir4ThaiCa()
      const externalServices = await Promise.all(
        targets.map((t) => probeSingleTarget(t, air4ThaiCa))
      )

      const database = getDatabaseHealth()
      const healthy = externalServices.filter((s) => s.status === 'healthy').length
      const warning = externalServices.filter((s) => s.status === 'warning').length
      const critical = externalServices.filter((s) => s.status === 'critical').length

      let overallStatus: MonitorHealthStatus = database.status
      if (critical > 0) {
        overallStatus = 'critical'
      } else if (warning > 0 && overallStatus === 'healthy') {
        overallStatus = 'warning'
      }

      const doneAt = Date.now()
      const payload: DependenciesMetrics = {
        status: overallStatus,
        collectedAt: new Date().toISOString(),
        cached: false,
        cooldownRemainingSec: Math.ceil(FORCE_COOLDOWN_MS / 1000),
        database,
        externalSummary: {
          total: externalServices.length,
          healthy,
          warning,
          critical,
        },
        externalServices,
      }

      cachedDeps = {
        expiresAt: doneAt + CACHE_TTL_MS,
        lastProbedAt: doneAt,
        payload,
      }

      return payload
    } finally {
      inflightDeps = null
    }
  })()

  return inflightDeps
}
