import { apiRequest } from '../client'
import type {
  AdminStatusReport,
  AdminUserRecord,
  ApplicationMetrics,
  ContainersMetrics,
  DependenciesMetrics,
  InfrastructureMetrics,
  IntegrityCheckResult,
  MonitoringOverview,
  PruneResult,
  UserRole,
  WalCheckpointResult,
} from '../../types/pm25'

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

  monitoringOverview: (signal?: AbortSignal) =>
    apiRequest<MonitoringOverview>('/api/admin/monitoring/overview', {
      withAuth: true,
      signal,
    }),

  monitoringInfrastructure: (signal?: AbortSignal) =>
    apiRequest<InfrastructureMetrics>('/api/admin/monitoring/infrastructure', {
      withAuth: true,
      signal,
    }),

  monitoringContainers: (refresh = false, signal?: AbortSignal) =>
    apiRequest<ContainersMetrics>(
      `/api/admin/monitoring/containers${refresh ? '?refresh=1' : ''}`,
      { withAuth: true, signal }
    ),

  monitoringApplication: (signal?: AbortSignal) =>
    apiRequest<ApplicationMetrics>('/api/admin/monitoring/application', {
      withAuth: true,
      signal,
    }),

  monitoringDependencies: (refresh = false, signal?: AbortSignal) =>
    apiRequest<DependenciesMetrics>(
      `/api/admin/monitoring/dependencies${refresh ? '?refresh=1' : ''}`,
      { withAuth: true, signal, timeoutMs: 20000 }
    ),

  walCheckpoint: () =>
    apiRequest<WalCheckpointResult>('/api/admin/maintenance/wal-checkpoint', {
      method: 'POST',
      withAuth: true,
    }),

  pruneData: (retentionDays: number) =>
    apiRequest<PruneResult>('/api/admin/maintenance/prune', {
      method: 'POST',
      body: JSON.stringify({ retentionDays }),
      withAuth: true,
    }),

  integrityCheck: () =>
    apiRequest<IntegrityCheckResult>('/api/admin/maintenance/integrity-check', {
      method: 'POST',
      withAuth: true,
      timeoutMs: 30000,
    }),
}
