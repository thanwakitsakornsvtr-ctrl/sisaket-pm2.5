import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { SERVER_ENV } from '../config/env.js'
import { getDb } from '../db/database.js'

export type UserRole = 'admin' | 'user'

export interface AuthUser {
  id: number
  username: string
  role: UserRole
  fullName: string
  organization: string
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

interface TokenPayload {
  sub: number
  username: string
  role: UserRole
}

export function signAuthToken(user: {
  id: number
  username: string
  role: UserRole
}): string {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    SERVER_ENV.jwtSecret,
    { expiresIn: '24h' }
  )
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : null

  if (!token) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' })
    return
  }

  try {
    const decoded = jwt.verify(token, SERVER_ENV.jwtSecret) as unknown as TokenPayload
    const db = getDb()
    const row = db
      .prepare(
        'SELECT id, username, role, full_name, organization, is_active FROM users WHERE id = ?'
      )
      .get(decoded.sub) as
      | {
          id: number
          username: string
          role: UserRole
          full_name: string
          organization: string
          is_active: number
        }
      | undefined

    if (!row || row.is_active !== 1) {
      res.status(401).json({ error: 'บัญชีผู้ใช้ถูกระงับหรือไม่พบในระบบ' })
      return
    }

    req.user = {
      id: row.id,
      username: row.username,
      role: row.role,
      fullName: row.full_name,
      organization: row.organization,
    }
    next()
  } catch {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' })
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' })
      return
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงส่วนนี้' })
      return
    }
    next()
  }
}
