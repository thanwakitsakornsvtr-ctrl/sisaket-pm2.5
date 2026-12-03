import test from 'node:test'
import assert from 'node:assert/strict'
import {
  apiRequest,
  AppError,
  getStoredToken,
  setStoredToken,
  setUnauthorizedListener,
} from '../src/services/client.ts'

test('apiRequest normalizes 401 and triggers unauthorized listener', async () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
    configurable: true,
  })

  setStoredToken('expired-jwt')
  assert.equal(getStoredToken(), 'expired-jwt')

  let unauthorizedTriggered = false
  setUnauthorizedListener(() => {
    unauthorizedTriggered = true
  })

  const origFetch = globalThis.fetch
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'Token expired' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch

  try {
    await assert.rejects(
      () => apiRequest('/api/agency/dashboard', { withAuth: true }),
      (err: unknown) => {
        assert.ok(err instanceof AppError)
        assert.equal(err.code, 'UNAUTHORIZED')
        assert.equal(err.status, 401)
        return true
      }
    )
    assert.equal(unauthorizedTriggered, true)
    assert.equal(getStoredToken(), null)
  } finally {
    globalThis.fetch = origFetch
    setUnauthorizedListener(null)
  }
})

test('apiRequest maps 403 and network errors to structured AppError codes', async () => {
  const origFetch = globalThis.fetch

  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })) as typeof fetch

  try {
    await assert.rejects(
      () => apiRequest('/api/admin/users', { withAuth: true }),
      (err: unknown) => err instanceof AppError && err.code === 'FORBIDDEN'
    )

    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch

    await assert.rejects(
      () => apiRequest('/api/public/overview'),
      (err: unknown) => err instanceof AppError && err.code === 'NETWORK_OFFLINE'
    )
  } finally {
    globalThis.fetch = origFetch
  }
})
