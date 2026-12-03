/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string
  readonly VITE_PROVINCE_CODE?: string
  readonly VITE_PROVINCE_NAME_TH?: string
  readonly VITE_PROVINCE_NAME_EN?: string
  readonly VITE_DEFAULT_AMPHOE_CODE?: string
  readonly VITE_GISTDA_API_BASE_URL?: string
  readonly VITE_GISTDA_PROXY_PATH?: string
  readonly VITE_GISTDA_BATCH_SIZE?: string
  readonly VITE_SNAPSHOT_FALLBACK_URL?: string
  readonly VITE_STALE_THRESHOLD_MINUTES?: string
  readonly VITE_CMUCCDC_API_BASE_URL?: string
  readonly VITE_CMUCCDC_PROXY_PATH?: string
  readonly VITE_CMUCCDC_FALLBACK_URL?: string
  readonly VITE_OPEN_METEO_API_BASE_URL?: string
  readonly VITE_GEOJSON_PROVINCE_URL?: string
  readonly VITE_GEOJSON_DISTRICTS_URL?: string
  readonly VITE_GEOJSON_SUBDISTRICTS_URL?: string
  readonly VITE_MAP_TILE_URL?: string
  readonly VITE_MAP_ATTRIBUTION?: string
  readonly VITE_MAP_CENTER_LAT?: string
  readonly VITE_MAP_CENTER_LNG?: string
  readonly VITE_MAP_DEFAULT_ZOOM?: string
  readonly VITE_MAP_MIN_ZOOM?: string
  readonly VITE_MAP_MAX_ZOOM?: string
  readonly VITE_MAP_TAMBON_ZOOM_THRESHOLD?: string
  readonly VITE_ALLOWED_HOSTS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
