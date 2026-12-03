import { apiRequest } from '../client'
import type { AdminStatusReport, AdminUserRecord, UserRole } from '../../types/pm25'

export const adminRepository = {
  users: (signal?: AbortSignal) =>
    apiRequest<{ users: AdminUserRecord[] }>('/api/admin/users', {
      withAuth: true,
      signal,
    }),

  createUser: (payload: {
    username: string
    password: string
    role: UserRole
    fullName: string
    organization: string
  }) =>
    apiRequest<{ id: number }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
      withAuth: true,
    }),

  updateUser: (
    id: number,
    payload: {
      fullName?: string
      organization?: string
      role?: UserRole
      isActive?: boolean
      password?: string
    }
  ) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      withAuth: true,
    }),

  deleteUser: (id: number) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${id}`, {
      method: 'DELETE',
      withAuth: true,
    }),

  status: (signal?: AbortSignal) =>
    apiRequest<AdminStatusReport>('/api/admin/status', {
      withAuth: true,
      signal,
    }),

  collectNow: () =>
    apiRequest<{
      status: string
      pm25Rows: number
      windRows: number
      hotspotRows: number
      notes: string
    }>('/api/admin/collect-now', {
      method: 'POST',
      withAuth: true,
      timeoutMs: 60000,
    }),
}
