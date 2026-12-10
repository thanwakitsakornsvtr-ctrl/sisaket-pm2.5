import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { agencyRepository } from '../../../services/agency/agencyRepository'
import { isAbortError } from '../../../services/client'
import type {
  GistdaHourlyRange,
  GistdaMapHourOption,
  GistdaMapSnapshotPayload,
} from '../../../types/pm25'

interface UseGistdaMapHistoryParams {
  enabled: boolean
  initialRange?: GistdaHourlyRange
  initialRecordedAt?: string
  onFilterChange?: (params: { range: GistdaHourlyRange; dt: string }) => void
}

export function useGistdaMapHistory({
  enabled,
  initialRange = '48h',
  initialRecordedAt = '',
  onFilterChange,
}: UseGistdaMapHistoryParams) {
  const [range, setRange] = useState<GistdaHourlyRange>(initialRange)
  const [hours, setHours] = useState<GistdaMapHourOption[]>([])
  const [hoursLoading, setHoursLoading] = useState<boolean>(false)
  const [hoursError, setHoursError] = useState<string | null>(null)

  const [selectedDt, setSelectedDt] = useState<string>(initialRecordedAt)
  const [snapshot, setSnapshot] = useState<GistdaMapSnapshotPayload | null>(null)
  const [snapLoading, setSnapLoading] = useState<boolean>(false)
  const [snapError, setSnapError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)

  const snapshotCacheRef = useRef<Map<string, GistdaMapSnapshotPayload>>(new Map())

  // Keep local state in sync when URL query params change externally (e.g. Back/Forward or deep link)
  useEffect(() => {
    if (initialRange && initialRange !== range) {
      setIsPlaying(false)
      setRange(initialRange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRange])

  useEffect(() => {
    if (initialRecordedAt && initialRecordedAt !== selectedDt) {
      setSelectedDt(initialRecordedAt)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRecordedAt])

  // Stop playback when leaving history mode
  useEffect(() => {
    if (!enabled) {
      setIsPlaying(false)
    }
  }, [enabled])

  const loadHours = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled) return
      setHoursLoading(true)
      setHoursError(null)
      try {
        const res = await agencyRepository.gistdaMapHours(range, signal)
        setHours(res.hours)
        setSelectedDt((prev) => {
          if (prev && res.hours.some((h) => h.recordedAt === prev)) return prev
          const last = res.hours[res.hours.length - 1]
          return last ? last.recordedAt : ''
        })
      } catch (err) {
        if (isAbortError(err)) return
        setHoursError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายการชั่วโมงย้อนหลังของ GISTDA ได้'
        )
      } finally {
        if (!signal?.aborted) {
          setHoursLoading(false)
        }
      }
    },
    [enabled, range]
  )

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    void loadHours(controller.signal)
    return () => controller.abort()
  }, [enabled, loadHours])

  const loadSnapshot = useCallback(
    async (dt: string, signal?: AbortSignal) => {
      if (!enabled || !dt) return
      const cached = snapshotCacheRef.current.get(dt)
      if (cached) {
        setSnapshot(cached)
        setSnapError(null)
        return
      }
      setSnapLoading(true)
      setSnapError(null)
      try {
        const res = await agencyRepository.gistdaMapSnapshot(dt, signal)
        snapshotCacheRef.current.set(dt, res)
        setSnapshot(res)
      } catch (err) {
        if (isAbortError(err)) return
        setSnapError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลแผนที่ GISTDA ในชั่วโมงนี้ได้'
        )
      } finally {
        if (!signal?.aborted) {
          setSnapLoading(false)
        }
      }
    },
    [enabled]
  )

  useEffect(() => {
    if (!enabled || !selectedDt) return
    const controller = new AbortController()
    void loadSnapshot(selectedDt, controller.signal)
    return () => controller.abort()
  }, [enabled, selectedDt, loadSnapshot])

  const onFilterChangeRef = useRef(onFilterChange)
  onFilterChangeRef.current = onFilterChange
  const lastSyncSigRef = useRef<string>('')

  useEffect(() => {
    if (!enabled) {
      lastSyncSigRef.current = ''
      return
    }
    if (!selectedDt) return
    const sig = `${range}|${selectedDt}`
    if (lastSyncSigRef.current === sig) return
    lastSyncSigRef.current = sig
    onFilterChangeRef.current?.({ range, dt: selectedDt })
  }, [enabled, range, selectedDt])

  useEffect(() => {
    if (!enabled || !isPlaying || hours.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPlaying(false)
      return
    }
    const timer = window.setInterval(() => {
      setSelectedDt((prev) => {
        const idx = hours.findIndex((h) => h.recordedAt === prev)
        if (idx === -1 || idx >= hours.length - 1) return hours[0].recordedAt
        return hours[idx + 1].recordedAt
      })
    }, 950)
    return () => window.clearInterval(timer)
  }, [enabled, isPlaying, hours])

  const currentIndex = useMemo(
    () => hours.findIndex((h) => h.recordedAt === selectedDt),
    [hours, selectedDt]
  )

  const handleStepHour = useCallback(
    (delta: number) => {
      if (hours.length === 0) return
      setIsPlaying(false)
      const idx = currentIndex >= 0 ? currentIndex : hours.length - 1
      const nextIdx = Math.max(0, Math.min(hours.length - 1, idx + delta))
      setSelectedDt(hours[nextIdx].recordedAt)
    },
    [hours, currentIndex]
  )

  const handleChangeRange = useCallback((nextRange: GistdaHourlyRange) => {
    setIsPlaying(false)
    setRange(nextRange)
  }, [])

  const handleSelectDt = useCallback((dt: string) => {
    setIsPlaying(false)
    setSelectedDt(dt)
  }, [])

  const currentHourOption =
    currentIndex >= 0 ? hours[currentIndex] : undefined

  return {
    range,
    hours,
    hoursLoading,
    hoursError,
    selectedDt,
    snapshot,
    snapLoading,
    snapError,
    isPlaying,
    currentIndex,
    currentHourOption,
    setIsPlaying,
    handleChangeRange,
    handleSelectDt,
    handleStepHour,
    reloadHours: loadHours,
  }
}
