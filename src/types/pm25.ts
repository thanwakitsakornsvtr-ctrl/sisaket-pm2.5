export type AdminLevel = 'province' | 'amphoe' | 'tambon'

export type DataSourceType = 'live-gistda' | 'snapshot-fallback'

export type AqiLevelKey =
  | 'very-good'
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'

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

export interface SisaketDataset {
  source: DataSourceType
  fetchedAt: string
  datetimeThai?: DateTimeInfo
  datetimeEng?: DateTimeInfo
  province: ProvincePm25
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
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

export interface SimulationConfig {
  enabled: boolean
  offset: number
  multiplier: number
  scenarioLabel: string
}

export interface LocationSelection {
  amphoeId: number | null
  tambonId: number | null
  searchQuery: string
}
