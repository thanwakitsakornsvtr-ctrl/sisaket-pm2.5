function getStr(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : fallback
}

function getNum(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && value !== undefined && value.trim() !== ''
    ? parsed
    : fallback
}

export const ENV = {
  app: {
    title: getStr(
      import.meta.env.VITE_APP_TITLE,
      'PM2.5 จังหวัดศรีสะเกษ — Data Verification & Map'
    ),
  },
  province: {
    code: getNum(import.meta.env.VITE_PROVINCE_CODE, 33),
    nameTh: getStr(import.meta.env.VITE_PROVINCE_NAME_TH, 'ศรีสะเกษ'),
    nameEn: getStr(import.meta.env.VITE_PROVINCE_NAME_EN, 'Si Sa Ket'),
    defaultAmphoeCode: getNum(import.meta.env.VITE_DEFAULT_AMPHOE_CODE, 3301),
  },
  gistda: {
    apiBaseUrl: getStr(
      import.meta.env.VITE_GISTDA_API_BASE_URL,
      'https://pm25.gistda.or.th/rest'
    ).replace(/\/+$/, ''),
    proxyPath: getStr(
      import.meta.env.VITE_GISTDA_PROXY_PATH,
      '/api/gistda'
    ).replace(/\/+$/, ''),
    batchSize: Math.max(1, getNum(import.meta.env.VITE_GISTDA_BATCH_SIZE, 6)),
    snapshotFallbackUrl: getStr(
      import.meta.env.VITE_SNAPSHOT_FALLBACK_URL,
      '/data/gistda-sisaket-snapshot.json'
    ),
    staleThresholdMinutes: Math.max(
      30,
      getNum(import.meta.env.VITE_STALE_THRESHOLD_MINUTES, 120)
    ),
  },
  cmuccdc: {
    apiBaseUrl: getStr(
      import.meta.env.VITE_CMUCCDC_API_BASE_URL,
      'https://www.cmuccdc.org/api/ccdc'
    ).replace(/\/+$/, ''),
    proxyPath: getStr(
      import.meta.env.VITE_CMUCCDC_PROXY_PATH,
      '/api/cmuccdc'
    ).replace(/\/+$/, ''),
    fallbackUrl: getStr(
      import.meta.env.VITE_CMUCCDC_FALLBACK_URL,
      '/data/cmuccdc-sisaket-stations.json'
    ),
  },
  openMeteo: {
    apiBaseUrl: getStr(
      import.meta.env.VITE_OPEN_METEO_API_BASE_URL,
      'https://air-quality-api.open-meteo.com/v1'
    ).replace(/\/+$/, ''),
  },
  geojson: {
    provinceUrl: getStr(
      import.meta.env.VITE_GEOJSON_PROVINCE_URL,
      '/geojson/sisaket-province.geojson'
    ),
    districtsUrl: getStr(
      import.meta.env.VITE_GEOJSON_DISTRICTS_URL,
      '/geojson/sisaket-districts.geojson'
    ),
    subdistrictsUrl: getStr(
      import.meta.env.VITE_GEOJSON_SUBDISTRICTS_URL,
      '/geojson/sisaket-subdistricts.geojson'
    ),
  },
  map: {
    tileUrl: getStr(
      import.meta.env.VITE_MAP_TILE_URL,
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    ),
    attribution: getStr(
      import.meta.env.VITE_MAP_ATTRIBUTION,
      '&copy; OpenStreetMap contributors | GISTDA • CMUCCDC • Open-Meteo'
    ),
    centerLat: getNum(import.meta.env.VITE_MAP_CENTER_LAT, 15.05),
    centerLng: getNum(import.meta.env.VITE_MAP_CENTER_LNG, 104.33),
    defaultZoom: getNum(import.meta.env.VITE_MAP_DEFAULT_ZOOM, 9.2),
    minZoom: getNum(import.meta.env.VITE_MAP_MIN_ZOOM, 8),
    maxZoom: getNum(import.meta.env.VITE_MAP_MAX_ZOOM, 15),
    tambonZoomThreshold: getNum(
      import.meta.env.VITE_MAP_TAMBON_ZOOM_THRESHOLD,
      10
    ),
  },
} as const
