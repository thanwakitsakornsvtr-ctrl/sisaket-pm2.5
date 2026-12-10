import fs from 'node:fs'
import { Router } from 'express'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { requireAuth, requireRole, type UserRole } from '../middleware/auth.js'
import { runCollectionCycle } from '../services/collectorService.js'
import { getApplicationMetrics } from '../services/monitoring/appTelemetryService.js'
import { getContainersMetrics } from '../services/monitoring/dockerMonitorService.js'
import { getDependenciesMetrics } from '../services/monitoring/dependencyMonitorService.js'
import { getInfrastructureMetrics } from '../services/monitoring/infraMonitorService.js'
import { getMonitoringOverview } from '../services/monitoring/overviewService.js'
import { hashPassword } from '../utils/password.js'

export const adminRouter = Router()

adminRouter.use(requireAuth, requireRole('admin'))

adminRouter.get('/users', (_req, res) => {
  const db = getDb()
  const users = db
    .prepare(
      `SELECT id, username, role, full_name, organization, is_active, created_at, updated_at
       FROM users ORDER BY id ASC`
    )
    .all()
  res.json({ users })
})

adminRouter.post('/users', (req, res) => {
  const { username, password, role, fullName, organization } = req.body as {
    username?: string
    password?: string
    role?: UserRole
    fullName?: string
    organization?: string
  }

  if (!username?.trim() || !password || password.length < 6 || !fullName?.trim()) {
    res.status(400).json({
      error: 'กรุณาระบุชื่อผู้ใช้ รหัสผ่าน (อย่างน้อย 6 ตัวอักษร) และชื่อ-นามสกุล',
    })
    return
  }

  const userRole: UserRole = role === 'admin' ? 'admin' : 'user'
  const db = getDb()

  const exists = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(username.trim())
  if (exists) {
    res.status(409).json({ error: 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว' })
    return
  }

  const result = db
    .prepare(
      `INSERT INTO users (username, password_hash, role, full_name, organization, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .run(
      username.trim(),
      hashPassword(password),
      userRole,
      fullName.trim(),
      (organization ?? '').trim()
    )

  res.status(201).json({ id: Number(result.lastInsertRowid) })
})

adminRouter.patch('/users/:id', (req, res) => {
  const targetId = Number(req.params.id)
  const { fullName, organization, role, isActive, password } = req.body as {
    fullName?: string
    organization?: string
    role?: UserRole
    isActive?: boolean
    password?: string
  }

  const db = getDb()
  const target = db
    .prepare('SELECT id, role, is_active FROM users WHERE id = ?')
    .get(targetId) as { id: number; role: UserRole; is_active: number } | undefined

  if (!target) {
    res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้' })
    return
  }

  if (targetId === req.user!.id && isActive === false) {
    res.status(400).json({ error: 'ไม่สามารถระงับบัญชีแอดมินที่กำลังใช้งานอยู่ได้' })
    return
  }

  if (fullName !== undefined) {
    db.prepare(
      `UPDATE users SET full_name = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(fullName.trim(), targetId)
  }
  if (organization !== undefined) {
    db.prepare(
      `UPDATE users SET organization = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(organization.trim(), targetId)
  }
  if (role === 'admin' || role === 'user') {
    db.prepare(
      `UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(role, targetId)
  }
  if (typeof isActive === 'boolean') {
    db.prepare(
      `UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(isActive ? 1 : 0, targetId)
  }
  if (password && password.length >= 6) {
    db.prepare(
      `UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(hashPassword(password), targetId)
  }

  res.json({ ok: true })
})

adminRouter.delete('/users/:id', (req, res) => {
  const targetId = Number(req.params.id)
  if (targetId === req.user!.id) {
    res.status(400).json({ error: 'ไม่สามารถลบบัญชีแอดมินที่กำลังล็อกอินอยู่ได้' })
    return
  }
  const db = getDb()
  db.prepare('DELETE FROM users WHERE id = ?').run(targetId)
  res.json({ ok: true })
})

adminRouter.get('/status', (_req, res) => {
  const db = getDb()
  const count = (tbl: string) =>
    (db.prepare(`SELECT COUNT(*) as c FROM ${tbl}`).get() as { c: number }).c

  const runs = db
    .prepare('SELECT * FROM collector_runs ORDER BY id DESC LIMIT 10')
    .all()

  res.json({
    dbPath: SERVER_ENV.dbPath,
    collectIntervalMinutes: SERVER_ENV.collectIntervalMinutes,
    nasaFirmsConfigured: Boolean(SERVER_ENV.nasaFirms.mapKey),
    counts: {
      users: count('users'),
      pm25Snapshots: count('pm25_snapshots'),
      windSnapshots: count('wind_snapshots'),
      hotspotEvents: count('hotspot_events'),
      watchlistRules: count('watchlist_rules'),
      alertLogs: count('alert_logs'),
    },
    recentRuns: runs,
  })
})

adminRouter.post('/collect-now', async (_req, res) => {
  try {
    const result = await runCollectionCycle()
    res.json(result)
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Collector failed',
    })
  }
})

// ==========================================
// 4-Layer System Monitoring Endpoints
// ==========================================
adminRouter.get('/monitoring/overview', async (_req, res) => {
  try {
    const overview = await getMonitoringOverview()
    res.json(overview)
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านสรุปสถานะระบบได้',
    })
  }
})

adminRouter.get('/monitoring/infrastructure', (_req, res) => {
  try {
    res.json(getInfrastructureMetrics())
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านเมทริกซ์โครงสร้างพื้นฐานได้',
    })
  }
})

adminRouter.get('/monitoring/containers', async (req, res) => {
  try {
    const force = req.query.refresh === '1'
    res.json(await getContainersMetrics(force))
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถตรวจสอบสถานะ Docker Containers ได้',
    })
  }
})

adminRouter.get('/monitoring/application', (_req, res) => {
  try {
    res.json(getApplicationMetrics())
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านข้อมูล Application Telemetry ได้',
    })
  }
})

adminRouter.get('/monitoring/dependencies', async (req, res) => {
  try {
    const force = req.query.refresh === '1'
    res.json(await getDependenciesMetrics(force))
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'ไม่สามารถตรวจสอบฐานข้อมูลและบริการภายนอกได้',
    })
  }
})

// ==========================================
// Database Maintenance Actions
// ==========================================
adminRouter.post('/maintenance/wal-checkpoint', (_req, res) => {
  try {
    const db = getDb()
    const row = db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get() as
      | { busy?: number; log?: number; checkpointed?: number }
      | undefined
    const safeSize = (p: string) => {
      try {
        return fs.statSync(p).size
      } catch {
        return 0
      }
    }
    res.json({
      ok: true,
      busy: Number(row?.busy ?? 0),
      logFrames: Number(row?.log ?? 0),
      checkpointedFrames: Number(row?.checkpointed ?? 0),
      dbBytes: safeSize(SERVER_ENV.dbPath),
      walBytes: safeSize(`${SERVER_ENV.dbPath}-wal`),
    })
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'ไม่สามารถทำ WAL Checkpoint ได้',
    })
  }
})

adminRouter.post('/maintenance/prune', (req, res) => {
  const rawDays = Number(
    (req.body as { retentionDays?: number } | undefined)?.retentionDays ?? 30
  )
  if (!Number.isFinite(rawDays) || rawDays < 7 || rawDays > 365) {
    res.status(400).json({
      error: 'กรุณาระบุจำนวนวันเก็บรักษา (retentionDays) ระหว่าง 7 ถึง 365 วัน',
    })
    return
  }

  const retentionDays = Math.floor(rawDays)
  const modifier = `-${retentionDays} days`
  const db = getDb()
  db.exec('BEGIN')
  try {
    const mRes = db
      .prepare(
        `DELETE FROM app_metrics_snapshots WHERE recorded_at < datetime('now', ?)`
      )
      .run(modifier)
    const cRes = db
      .prepare(
        `DELETE FROM collector_runs WHERE finished_at < datetime('now', ?)`
      )
      .run(modifier)
    const aRes = db
      .prepare(
        `DELETE FROM alert_logs WHERE acknowledged_at IS NOT NULL AND triggered_at < datetime('now', ?)`
      )
      .run(modifier)
    db.exec('COMMIT')

    res.json({
      ok: true,
      retentionDays,
      deleted: {
        metricsRows: Number(mRes.changes),
        collectorRuns: Number(cRes.changes),
        alertLogs: Number(aRes.changes),
      },
    })
  } catch (err) {
    db.exec('ROLLBACK')
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'ไม่สามารถล้างข้อมูลเก่าได้',
    })
  }
})

adminRouter.post('/maintenance/integrity-check', (_req, res) => {
  try {
    const db = getDb()
    const t0 = performance.now()
    const row = db.prepare('PRAGMA integrity_check').get() as
      | { integrity_check?: string }
      | undefined
    const durationMs = Number((performance.now() - t0).toFixed(2))
    const result = String(row?.integrity_check ?? 'unknown')
    res.json({
      ok: result.toLowerCase() === 'ok',
      result,
      durationMs,
    })
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'ไม่สามารถตรวจความสมบูรณ์ฐานข้อมูลได้',
    })
  }
})
