import cors from 'cors'
import express from 'express'
import { SERVER_ENV } from './config/env.js'
import { getDb } from './db/database.js'
import { adminRouter } from './routes/admin.routes.js'
import { agencyRouter } from './routes/agency.routes.js'
import { authRouter } from './routes/auth.routes.js'
import { publicRouter } from './routes/public.routes.js'
import { runCollectionCycle } from './services/collectorService.js'

const app = express()
app.use(cors())
app.use(express.json())

// Initialize SQLite database
getDb()

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() })
})

app.use('/api/auth', authRouter)
app.use('/api/public', publicRouter)
app.use('/api/agency', agencyRouter)
app.use('/api/admin', adminRouter)

app.listen(SERVER_ENV.port, '127.0.0.1', () => {
  console.log(
    `Sisaket PM2.5 Backend listening on http://127.0.0.1:${SERVER_ENV.port}`
  )
})

// Periodic hourly data collection into SQLite
const intervalMs = SERVER_ENV.collectIntervalMinutes * 60 * 1000
setInterval(() => {
  runCollectionCycle()
    .then((r) => console.log('Scheduled collection completed:', r.pm25Rows, 'rows'))
    .catch((e) => console.error('Scheduled collection error:', e))
}, intervalMs)
