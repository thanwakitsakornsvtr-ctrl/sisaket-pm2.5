import cors from 'cors'
import express from 'express'
import { SERVER_ENV } from './config/env.js'
import { closeDb, getDb } from './db/database.js'
import { adminRouter } from './routes/admin.routes.js'
import { agencyRouter } from './routes/agency.routes.js'
import { authRouter } from './routes/auth.routes.js'
import { publicRouter } from './routes/public.routes.js'
import { runCollectionCycle } from './services/collectorService.js'
import {
  appTelemetryMiddleware,
  persistAppMetricsSnapshot,
} from './services/monitoring/appTelemetryService.js'

const app = express()
app.use(cors())
app.use(express.json())
app.use(appTelemetryMiddleware)

// Initialize SQLite database
getDb()

app.get('/api/health', (_req, res) => {
  try {
    getDb().prepare('SELECT 1 as ok').get()
    res.json({ ok: true, db: true, time: new Date().toISOString() })
  } catch {
    res.status(503).json({ ok: false, db: false, time: new Date().toISOString() })
  }
})

app.use('/api/auth', authRouter)
app.use('/api/public', publicRouter)
app.use('/api/agency', agencyRouter)
app.use('/api/admin', adminRouter)

const server = app.listen(SERVER_ENV.port, SERVER_ENV.host, () => {
  console.log(
    `Sisaket PM2.5 Backend listening on http://${SERVER_ENV.host}:${SERVER_ENV.port}`
  )
})

// Smart GISTDA-aligned hourly collector (prevents skipped hours & restart drift)
let collectionInFlight = false

async function getLatestGistdaLiveDt(): Promise<string | null> {
  try {
    const res = await fetch(
      `${SERVER_ENV.gistda.baseUrl}/getPm25byProvince`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    const json = (await res.json()) as {
      data?: Array<{ pv_idn?: number; dt?: string }>
    }
    const row = json.data?.find(
      (p) => Number(p.pv_idn) === SERVER_ENV.province.code
    )
    return row?.dt ?? null
  } catch {
    return null
  }
}

async function checkAndCollect(reason: 'startup' | 'tick') {
  if (collectionInFlight) return
  collectionInFlight = true
  try {
    const db = getDb()
    const dbLatest = db
      .prepare(
        `SELECT MAX(recorded_at) as dt FROM pm25_snapshots WHERE source = 'gistda' AND level = 'province'`
      )
      .get() as { dt: string | null }
    const lastRun = db
      .prepare(
        `SELECT finished_at FROM collector_runs WHERE status = 'ok' ORDER BY id DESC LIMIT 1`
      )
      .get() as { finished_at: string } | undefined

    const intervalMs = SERVER_ENV.collectIntervalMinutes * 60 * 1000
    const lastRunMs = lastRun?.finished_at ? Date.parse(lastRun.finished_at) : 0
    const intervalElapsed = !lastRunMs || Date.now() - lastRunMs >= intervalMs

    const liveDt = await getLatestGistdaLiveDt()
    const hasNewGistdaHour = Boolean(
      liveDt && (!dbLatest.dt || liveDt > dbLatest.dt)
    )

    if (hasNewGistdaHour || intervalElapsed) {
      const r = await runCollectionCycle()
      console.log(
        `[${reason}] Collection completed: ${r.pm25Rows} pm25 rows (gistda dt=${liveDt ?? 'unknown'})`
      )
    }
  } catch (e) {
    console.error(`[${reason}] Scheduled collection error:`, e)
  } finally {
    collectionInFlight = false
  }
}

// Catch up immediately on boot if GISTDA already published a newer hour
void checkAndCollect('startup')

// Check every 15 minutes so new GISTDA hourly releases are captured promptly even if published after :00
const checkTimer = setInterval(() => {
  void checkAndCollect('tick')
}, 15 * 60 * 1000)

// Snapshot application latency & infra metrics every 5 minutes for trend charts
const metricsTimer = setInterval(() => {
  persistAppMetricsSnapshot()
}, 5 * 60 * 1000)

const shutdown = () => {
  clearInterval(checkTimer)
  clearInterval(metricsTimer)
  server.close(() => {
    closeDb()
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
