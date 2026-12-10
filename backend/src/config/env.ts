import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = path.resolve(__dirname, '../../..')

dotenv.config({ path: path.join(ROOT_DIR, '.env') })

function getStr(key: string, fallback: string): string {
  const v = process.env[key]?.trim()
  return v && v.length > 0 ? v : fallback
}

function getNum(key: string, fallback: number): number {
  const raw = process.env[key]?.trim()
  const n = Number(raw)
  return raw && Number.isFinite(n) ? n : fallback
}

const rawDbPath = getStr('SQLITE_DB_PATH', './backend/data/sisaket.sqlite')
const resolvedDbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(ROOT_DIR, rawDbPath)

export const SERVER_ENV = {
  host: getStr('SERVER_HOST', '127.0.0.1'),
  port: getNum('SERVER_PORT', 4000),
  dockerProxyUrl: getStr('DOCKER_PROXY_URL', ''),
  dbPath: resolvedDbPath,
  jwtSecret: getStr(
    'JWT_SECRET',
    'sisaket-pm25-dev-secret-change-in-production'
  ),
  collectIntervalMinutes: Math.max(5, getNum('COLLECT_INTERVAL_MINUTES', 60)),
  province: {
    code: getNum('VITE_PROVINCE_CODE', 33),
    nameTh: getStr('VITE_PROVINCE_NAME_TH', 'ศรีสะเกษ'),
    nameEn: getStr('VITE_PROVINCE_NAME_EN', 'Si Sa Ket'),
  },
  gistda: {
    baseUrl: getStr(
      'VITE_GISTDA_API_BASE_URL',
      'https://pm25.gistda.or.th/rest'
    ).replace(/\/+$/, ''),
    batchSize: Math.max(1, getNum('VITE_GISTDA_BATCH_SIZE', 6)),
    snapshotFallbackPath: path.join(
      ROOT_DIR,
      'frontend/public/data/gistda-sisaket-snapshot.json'
    ),
  },
  cmuccdc: {
    baseUrl: getStr(
      'VITE_CMUCCDC_API_BASE_URL',
      'https://www.cmuccdc.org/api/ccdc'
    ).replace(/\/+$/, ''),
    fallbackPath: path.join(
      ROOT_DIR,
      'frontend/public/data/cmuccdc-sisaket-stations.json'
    ),
    apiKey: getStr('CMUCCDC_API_KEY', ''),
    openApiBaseUrl: getStr(
      'CMUCCDC_OPEN_API_BASE_URL',
      'https://open-api.cmuccdc.org/api/dustboy'
    ).replace(/\/+$/, ''),
  },
  air4thai: {
    apiUrl: getStr(
      'AIR4THAI_API_URL',
      'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php'
    ),
    stationId: getStr('AIR4THAI_STATION_ID', '112t'),
    caPath: path.join(ROOT_DIR, 'backend/certs/letsencrypt-gen-y.pem'),
  },
  openMeteo: {
    airQualityBaseUrl: getStr(
      'VITE_OPEN_METEO_API_BASE_URL',
      'https://air-quality-api.open-meteo.com/v1'
    ).replace(/\/+$/, ''),
    weatherUrl: getStr(
      'OPEN_METEO_WEATHER_URL',
      'https://api.open-meteo.com/v1/forecast'
    ),
  },
  nasaFirms: {
    mapKey: getStr('NASA_FIRMS_MAP_KEY', ''),
    source: getStr('NASA_FIRMS_SOURCE', 'VIIRS_NOAA20_NRT'),
    bbox: getStr('NASA_FIRMS_BBOX', '103.8,14.2,105.1,15.6'),
  },
  seed: {
    adminUsername: getStr('SEED_ADMIN_USERNAME', 'admin'),
    adminPassword: getStr('SEED_ADMIN_PASSWORD', 'Admin@Sisaket2026'),
    adminFullName: getStr(
      'SEED_ADMIN_FULLNAME',
      'ผู้ดูแลระบบจังหวัดศรีสะเกษ'
    ),
    userUsername: getStr('SEED_USER_USERNAME', 'officer'),
    userPassword: getStr('SEED_USER_PASSWORD', 'Officer@Sisaket2026'),
    userFullName: getStr(
      'SEED_USER_FULLNAME',
      'เจ้าหน้าที่เฝ้าระวังฝุ่น (สสจ./ปภ. ศรีสะเกษ)'
    ),
  },
  geojson: {
    provincePath: path.join(ROOT_DIR, 'frontend/public/geojson/sisaket-province.geojson'),
    districtsPath: path.join(ROOT_DIR, 'frontend/public/geojson/sisaket-districts.geojson'),
    subdistrictsPath: path.join(
      ROOT_DIR,
      'frontend/public/geojson/sisaket-subdistricts.geojson'
    ),
  },
} as const
