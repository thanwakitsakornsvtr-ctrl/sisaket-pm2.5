import { SERVER_ENV } from '../config/env.js'
import { getDb } from './database.js'
import { hashPassword } from '../utils/password.js'
import { runCollectionCycle } from '../services/collectorService.js'

async function seed() {
  const db = getDb()

  // 1. Seed initial Admin & Agency User accounts
  const accounts = [
    {
      username: SERVER_ENV.seed.adminUsername,
      password: SERVER_ENV.seed.adminPassword,
      role: 'admin' as const,
      fullName: SERVER_ENV.seed.adminFullName,
      organization: 'ศูนย์บริหารจัดการระบบ PM2.5 จ.ศรีสะเกษ',
    },
    {
      username: SERVER_ENV.seed.userUsername,
      password: SERVER_ENV.seed.userPassword,
      role: 'user' as const,
      fullName: SERVER_ENV.seed.userFullName,
      organization: 'สสจ. / ปภ. จังหวัดศรีสะเกษ',
    },
  ]

  const upsertUser = db.prepare(`
    INSERT INTO users (username, password_hash, role, full_name, organization, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
    ON CONFLICT(username) DO UPDATE SET
      password_hash = excluded.password_hash,
      role = excluded.role,
      full_name = excluded.full_name,
      organization = excluded.organization,
      is_active = 1,
      updated_at = datetime('now')
  `)

  for (const acc of accounts) {
    upsertUser.run(
      acc.username,
      hashPassword(acc.password),
      acc.role,
      acc.fullName,
      acc.organization
    )
  }

  const officerRow = db
    .prepare('SELECT id FROM users WHERE username = ?')
    .get(SERVER_ENV.seed.userUsername) as { id: number }

  // 2. Seed initial Watchlist rules if none exist yet
  const existingRules = db
    .prepare('SELECT COUNT(*) as cnt FROM watchlist_rules')
    .get() as { cnt: number }

  if (existingRules.cnt === 0) {
    const insertRule = db.prepare(`
      INSERT INTO watchlist_rules (user_id, area_level, area_code, area_name_th, threshold_pm25, consecutive_hours)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    insertRule.run(officerRow.id, 'amphoe', '3301', 'อ.เมืองศรีสะเกษ', 37.5, 1)
    insertRule.run(officerRow.id, 'amphoe', '3317', 'อ.ภูสิงห์', 37.5, 1)
    insertRule.run(officerRow.id, 'amphoe', '3304', 'อ.กันทรลักษ์', 37.5, 1)
  }

  // 3. Collect initial PM2.5 + Wind + Hotspot snapshot into SQLite
  const collectResult = await runCollectionCycle()

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get() as {
    c: number
  }
  const pmCount = db
    .prepare('SELECT COUNT(*) as c FROM pm25_snapshots')
    .get() as { c: number }
  const windCount = db
    .prepare('SELECT COUNT(*) as c FROM wind_snapshots')
    .get() as { c: number }

  console.log('=== Seed & Initial Collection Completed ===')
  console.log(`Database: ${SERVER_ENV.dbPath}`)
  console.log(`Users seeded: ${userCount.c} (${accounts.map((a) => `${a.username}:${a.role}`).join(', ')})`)
  console.log(`PM2.5 rows in DB: ${pmCount.c} (new: ${collectResult.pm25Rows})`)
  console.log(`Wind rows in DB: ${windCount.c} (new: ${collectResult.windRows})`)
  console.log(`Hotspot notes: ${collectResult.notes}`)
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
