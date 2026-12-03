import { Router } from 'express'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'
import { requireAuth, requireRole, type UserRole } from '../middleware/auth.js'
import { runCollectionCycle } from '../services/collectorService.js'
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
