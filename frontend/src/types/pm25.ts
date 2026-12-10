export type AdminLevel = 'province' | 'amphoe' | 'tambon'

export type DataSourceType = 'live-gistda' | 'snapshot-fallback'

export type MapSourceMode =
  | 'all'
  | 'gistda'
  | 'air4thai'
  | 'dustboy'
  | 'open-meteo'
  | 'nasa-firms'

export type AqiLevelKey =
  | 'very-good'
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'

export type UserRole = 'admin' | 'user'

export interface AuthUser {
  id: number
  username: string
  role: UserRole
  fullName: string
  organization: string
}

export interface DateTimeInfo {
  dateThai?: string
  timeThai?: string
  dateEng?: string
  timeEng?: string
}

export interface ProvincePm25 {
  pv_idn: number
  pv_tn: string
  pv_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
}

export interface AmphoePm25 {
  ap_idn: number
  ap_tn: string
  ap_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
}

export interface TambonPm25 {
  tb_idn: number
  tb_tn: string
  tb_en: string
  ap_idn: number
  ap_tn: string
  ap_en: string
  pm25: number
  pm25Avg24hr: number
  dt: string
}

export interface DataHealthReport {
  validAmphoes: number
  validTambons: number
  invalidRecordsSkipped: number
  dataTimestampIso: string
  dataAgeMinutes: number
  isStale: boolean
}

export interface SisaketDataset {
  source: DataSourceType
  fetchedAt: string
  datetimeThai?: DateTimeInfo
  datetimeEng?: DateTimeInfo
  province: ProvincePm25
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
  health: DataHealthReport
}

export interface GeoFeatureProperties {
  code: string
  codes?: string[]
  province_code?: string
  district_code?: string
  name_th: string
  name_en: string
}

export type GeoCollection = GeoJSON.FeatureCollection<
  GeoJSON.Geometry,
  GeoFeatureProperties
>

export interface SisaketGeoData {
  province: GeoCollection
  districts: GeoCollection
  subdistricts: GeoCollection
}

export interface GroundSensorSite {
  id: string
  network: 'DustBoy' | 'Air4Thai'
  nameTh: string
  nameEn?: string
  lat: number
  lng: number
  active: boolean
  version?: string
  amphoeCode?: number
  amphoeNameTh?: string
  tambonCode?: number
  tambonNameTh?: string
  note?: string
}

export interface OpenMeteoHourlyPoint {
  time: string
  pm25: number | null
  isForecast: boolean
}

export interface OpenMeteoComparison {
  latitude: number
  longitude: number
  currentPm25: number | null
  currentPm10: number | null
  currentTime: string
  hourly: OpenMeteoHourlyPoint[]
  apiUrl: string
}

export interface LocationSelection {
  amphoeId: number | null
  tambonId: number | null
  searchQuery: string
}

export interface PublicGroupAdvice {
  group: string
  action: string
  level: 'safe' | 'caution' | 'alert'
}

export interface ActivityWindow {
  windowLabel: string
  avgCamsPm25: number | null
  status: 'good' | 'moderate' | 'high'
  advice: string
}

export interface PublicAreaPayload {
  areaCode: string
  level: AdminLevel
  nameTh: string
  parentCode: string
  parentNameTh: string
  pm25: number
  pm25Avg24h: number
  recordedAt: string
  guidance: {
    levelKey: AqiLevelKey
    labelTh: string
    color: string
    timeSlot?: 'morning' | 'afternoon' | 'evening' | 'night'
    timeSlotLabel?: string
    groups: PublicGroupAdvice[]
  }
  hasGroundSensor: boolean
  groundSensorCount: number
  groundSensors: GroundSensorSite[]
  trustNote: string
  avgWindSpeedKmh?: number | null
  windDirectionDeg?: number | null
  temperatureC?: number | null
  topAmphoes?: Array<{
    area_code: string
    area_name_th: string
    pm25: number
    pm25_avg_24h: number
  }>
  forecast?: {
    currentPm25: number | null
    hourly: OpenMeteoHourlyPoint[]
    activityWindows: ActivityWindow[]
  } | null
}

export interface PublicSearchItem {
  id: string
  type: 'amphoe' | 'tambon' | 'sensor' | 'poi'
  label: string
  sublabel: string
  areaCode: string
  pm25?: number
}

export interface PublicMapSummaryPayload {
  recordedAt: string
  amphoes: Array<{
    areaCode: string
    nameTh: string
    pm25: number
    pm25Avg24h: number
    levelKey: AqiLevelKey
    labelTh: string
    color: string
  }>
  groundSensors: GroundSensorSite[]
}

export interface WindVector {
  amphoe_code: string
  amphoe_name_th: string
  lat: number
  lng: number
  wind_speed_10m: number
  wind_direction_10m: number
  temperature_2m: number | null
  recorded_at: string
}

export type HotspotScope = 'sisaket' | 'thailand' | 'world'

export interface HotspotEvent {
  id: number | string
  acq_date: string
  acq_time: string
  acq_datetime: string
  lat: number
  lng: number
  confidence: string
  frp: number | null
  satellite: string
  amphoe_code: string
  amphoe_name_th: string
  tambon_code: string
  tambon_name_th: string
}

export interface HotspotsPagePayload {
  scope: HotspotScope
  configured: boolean
  source: string
  bbox: string
  page: number
  limit: number
  total: number
  totalPages: number
  fetchedAt: string
  items: HotspotEvent[]
}

export interface WatchlistRule {
  id: number
  user_id: number
  area_level: AdminLevel
  area_code: string
  area_name_th: string
  threshold_pm25: number
  consecutive_hours: number
  is_active: number
  created_at: string
  created_by: string
}

export interface AlertLog {
  id: number
  rule_id: number
  area_code: string
  area_name_th: string
  pm25: number
  threshold_pm25: number
  triggered_at: string
  acknowledged_by: number | null
  acknowledged_at: string | null
  ack_username: string | null
}

export interface Air4ThaiLiveReading {
  stationId: string
  nameTh: string
  areaTh: string
  lat: number
  lng: number
  amphoeNameTh: string
  tambonNameTh: string
  pm25: number | null
  pm10: number | null
  aqi: number | null
  o3: number | null
  co: number | null
  no2: number | null
  so2: number | null
  recordedAt: string
  source: 'live-air4thai' | 'cached-db' | 'unavailable'
  note?: string
}

export interface DustBoyStationReading {
  id: string
  stationId: string
  nameTh: string
  lat: number
  lng: number
  active: boolean
  amphoeCode?: number
  amphoeNameTh?: string
  tambonCode?: number
  tambonNameTh?: string
  pm25: number | null
  pm10: number | null
  aqi: number | null
  recordedAt: string | null
  readingSource: 'live-open-api' | 'cached-db' | 'registry-only'
}

export interface GroundComparisonPayload {
  fetchedAt: string
  air4thai: Air4ThaiLiveReading
  dustboy: {
    totalStations: number
    activeStations: number
    apiKeyConfigured: boolean
    liveReadingCount: number
    stations: DustBoyStationReading[]
  }
}

export interface PublicMethodologyPayload {
  source: DataSourceType
  fetchedAt: string
  province: ProvincePm25
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
  health: DataHealthReport
  groundComparison: GroundComparisonPayload
  openMeteo: OpenMeteoComparison | null
  windVectors: WindVector[]
  hotspotSummary: {
    configured: boolean
    source: string
    bbox: string
    recentCount: number
  }
  guidance: {
    levelKey: AqiLevelKey
    labelTh: string
    color: string
    timeSlot?: 'morning' | 'afternoon' | 'evening' | 'night'
    timeSlotLabel?: string
    groups: PublicGroupAdvice[]
  }
}

export interface AgencyDashboardPayload {
  recordedAt: string
  province: ProvincePm25
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
  groundSensors: GroundSensorSite[]
  groundComparison?: GroundComparisonPayload | null
  windVectors: WindVector[]
  hotspots: HotspotEvent[]
  hotspotConfig: {
    configured: boolean
    source: string
    bbox: string
  }
  activeAlertCount: number
  storedHoursCount: number
}

export interface HistoryPoint {
  bucket: string
  avg_pm25: number
  max_pm25: number
  min_pm25: number
  samples?: number
}

export type GistdaHourlyRange = '24h' | '48h' | '7d' | 'all'

export interface GistdaHourlyPoint {
  recordedAt: string
  pm25: number
  pm25Avg24h: number
}

export interface GistdaHourlyPayload {
  source: 'gistda'
  level: AdminLevel
  areaCode: string
  areaNameTh: string
  range: GistdaHourlyRange
  latestRecordedAt: string | null
  earliestRecordedAt: string | null
  summary: {
    count: number
    latestPm25: number | null
    latestAvg24h: number | null
    minPm25: number | null
    minAt: string | null
    maxPm25: number | null
    maxAt: string | null
    avgPm25: number | null
    exceedCount: number
  }
  points: GistdaHourlyPoint[]
}

export interface GistdaMapHourOption {
  recordedAt: string
  pm25: number
  pm25Avg24h: number
  amphoeCount: number
}

export interface GistdaMapHoursPayload {
  source: 'gistda'
  range: GistdaHourlyRange
  latestRecordedAt: string | null
  hours: GistdaMapHourOption[]
}

export interface GistdaMapSnapshotPayload {
  source: 'gistda'
  recordedAt: string
  province: ProvincePm25 | null
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
  summary: {
    amphoeCount: number
    tambonCount: number
    avgPm25: number | null
    minPm25: number | null
    minNameTh: string
    maxPm25: number | null
    maxNameTh: string
    exceedAmphoeCount: number
    exceedTambonCount: number
  }
}

export interface GistdaForecastPayload {
  source: 'gistda-db'
  level: AdminLevel
  areaCode: string
  currentPm25: number | null
  currentTime: string | null
  hourly: OpenMeteoHourlyPoint[]
}

export interface AdminUserRecord {
  id: number
  username: string
  role: UserRole
  full_name: string
  organization: string
  is_active: number
  created_at: string
  updated_at: string
}

export interface AdminStatusReport {
  dbPath: string
  collectIntervalMinutes: number
  nasaFirmsConfigured: boolean
  counts: {
    users: number
    pm25Snapshots: number
    windSnapshots: number
    hotspotEvents: number
    watchlistRules: number
    alertLogs: number
  }
  recentRuns: Array<{
    id: number
    started_at: string
    finished_at: string
    status: string
    pm25_rows: number
    wind_rows: number
    hotspot_rows: number
    notes: string
  }>
}
