import { Router } from 'express'
import { getDb } from '../db/database.js'
import { requireAuth, signAuthToken, type UserRole } from '../middleware/auth.js'
import { verifyPassword } from '../utils/password.js'

export const authRouter = Router()

authRouter.post('/login', (req, res) => {
  const { username, password } = req.body as {
    username?: string
    password?: string
  }

  if (!username || !password) {
    res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' })
    return
  }

  const db = getDb()
  const row = db
    .prepare(
      'SELECT id, username, password_hash, role, full_name, organization, is_active FROM users WHERE username = ?'
    )
    .get(username.trim()) as
    | {
        id: number
        username: string
        password_hash: string
        role: UserRole
        full_name: string
        organization: string
        is_active: number
      }
    | undefined

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' })
    return
  }

  if (row.is_active !== 1) {
    res.status(403).json({ error: 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' })
    return
  }

  const token = signAuthToken({
    id: row.id,
    username: row.username,
    role: row.role,
  })

  res.json({
    token,
    user: {
      id: row.id,
      username: row.username,
      role: row.role,
      fullName: row.full_name,
      organization: row.organization,
    },
  })
})

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})
