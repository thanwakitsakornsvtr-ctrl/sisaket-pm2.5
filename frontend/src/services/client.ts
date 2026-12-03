export type AppErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'NETWORK_OFFLINE'
  | 'TIMEOUT'
  | 'SERVER_ERROR'

export class AppError extends Error {
  readonly code: AppErrorCode
  readonly status?: number

  constructor(message: string, code: AppErrorCode, status?: number) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = status
  }
}

const TOKEN_STORAGE_KEY = 'sisaket_pm25_auth_token'
const DEFAULT_TIMEOUT_MS = 15000

let unauthorizedListener: (() => void) | null = null

export function setUnauthorizedListener(listener: (() => void) | null) {
  unauthorizedListener = listener
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function mapStatusToErrorCode(status: number): AppErrorCode {
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 400 || status === 422) return 'VALIDATION'
  return 'SERVER_ERROR'
}

export interface ApiRequestOptions extends RequestInit {
  withAuth?: boolean
  timeoutMs?: number
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    withAuth = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    ...fetchOptions
  } = options

  const headers = new Headers(fetchOptions.headers)
  if (!headers.has('Content-Type') && fetchOptions.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (withAuth) {
    const token = getStoredToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const controller = new AbortController()
  let timedOut = false
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort()
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  try {
    const res = await fetch(path, {
      ...fetchOptions,
      headers,
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string }
      const code = mapStatusToErrorCode(res.status)
      if (code === 'UNAUTHORIZED' && withAuth) {
        setStoredToken(null)
        unauthorizedListener?.()
      }
      throw new AppError(
        errBody.error || `เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ (HTTP ${res.status})`,
        code,
        res.status
      )
    }

    return (await res.json()) as T
  } catch (err) {
    if (err instanceof AppError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (timedOut) {
        throw new AppError('การเชื่อมต่อหมดเวลา กรุณาลองใหม่อีกครั้ง', 'TIMEOUT')
      }
      throw err
    }
    throw new AppError(
      'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต',
      'NETWORK_OFFLINE'
    )
  } finally {
    globalThis.clearTimeout(timeoutId)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

export async function fetchBlobWithAuth(
  path: string,
  signal?: AbortSignal
): Promise<Blob> {
  const token = getStoredToken()
  const res = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal,
  })
  if (!res.ok) {
    const code = mapStatusToErrorCode(res.status)
    if (code === 'UNAUTHORIZED') {
      setStoredToken(null)
      unauthorizedListener?.()
    }
    throw new AppError('ไม่สามารถดาวน์โหลดไฟล์ข้อมูลได้', code, res.status)
  }
  return res.blob()
}

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}
