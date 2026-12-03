import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react'
import { ENV } from '../config/env'
import {
  fetchRawGistdaEndpoint,
  GISTDA_BASE_URL,
  type RawEndpointResult,
} from '../services/gistdaService'
import type {
  AdminLevel,
  GroundSensorSite,
  LocationSelection,
  OpenMeteoComparison,
  SisaketDataset,
} from '../types/pm25'

interface JsonInspectorPageProps {
  dataset: SisaketDataset
  groundSensors: GroundSensorSite[]
  openMeteo: OpenMeteoComparison | null
  selection: LocationSelection
  onChangeSelection: (next: LocationSelection) => void
}

type InspectSource = 'gistda' | 'cmuccdc' | 'open-meteo'
type JsonScopeMode = 'filtered' | 'raw'

const SCHEMA_FIELDS = [
  { key: 'pv_idn', desc: 'รหัสจังหวัดตามกรมการปกครอง (ศรีสะเกษ = 33)' },
  { key: 'ap_idn', desc: 'รหัสอำเภอ 4 หลัก (เช่น 3301 = เมืองศรีสะเกษ)' },
  { key: 'tb_idn', desc: 'รหัสตำบล 6 หลัก (เช่น 330101 = เมืองเหนือ)' },
  { key: 'pm25', desc: 'ค่าประมาณการ PM2.5 จากโมเดล GISTDA (µg/m³)' },
  { key: 'pm25Avg24hr', desc: 'ค่าเฉลี่ยย้อนหลัง 24 ชั่วโมง (µg/m³)' },
  { key: 'dustboy_id', desc: 'รหัสจุดติดตั้งเซนเซอร์ CMUCCDC DustBoy' },
  { key: 'current.pm2_5', desc: 'ค่าจากโมเดล Copernicus CAMS (Open-Meteo)' },
]

export function JsonInspectorPage({
  dataset,
  groundSensors,
  openMeteo,
  selection,
  onChangeSelection,
}: JsonInspectorPageProps) {
  const [inspectSource, setInspectSource] = useState<InspectSource>('gistda')
  const [inspectLevel, setInspectLevel] = useState<AdminLevel>(() => {
    if (selection.tambonId !== null) return 'tambon'
    if (selection.amphoeId !== null) return 'amphoe'
    return 'province'
  })
  const [scopeMode, setScopeMode] = useState<JsonScopeMode>('filtered')
  const [rawResult, setRawResult] = useState<RawEndpointResult | null>(null)
  const [loadingRaw, setLoadingRaw] = useState<boolean>(false)
  const [rawError, setRawError] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  useEffect(() => {
    if (selection.tambonId !== null) {
      setInspectLevel('tambon')
    } else if (selection.amphoeId !== null) {
      setInspectLevel((prev) => (prev === 'province' ? 'amphoe' : prev))
    }
  }, [selection.amphoeId, selection.tambonId])

  const effectiveAmphoeId =
    selection.amphoeId ??
    dataset.amphoes[0]?.ap_idn ??
    ENV.province.defaultAmphoeCode

  const gistdaEndpointPath = useMemo(() => {
    if (inspectLevel === 'province') return 'getPm25byProvince'
    if (inspectLevel === 'amphoe')
      return `getPm25byAmphoe?pv_idn=${ENV.province.code}`
    return `getPm25byTambon?ap_idn=${effectiveAmphoeId}`
  }, [inspectLevel, effectiveAmphoeId])

  const activeApiUrl = useMemo(() => {
    if (inspectSource === 'cmuccdc') {
      return `${ENV.cmuccdc.apiBaseUrl}/stations`
    }
    if (inspectSource === 'open-meteo') {
      return (
        openMeteo?.apiUrl ??
        `${ENV.openMeteo.apiBaseUrl}/air-quality?latitude=${ENV.map.centerLat}&longitude=${ENV.map.centerLng}&current=pm2_5,pm10&hourly=pm2_5&past_days=2&forecast_days=1&timezone=Asia%2FBangkok`
      )
    }
    return `${GISTDA_BASE_URL}/${gistdaEndpointPath}`
  }, [inspectSource, gistdaEndpointPath, openMeteo?.apiUrl])

  const loadRawEndpoint = useCallback(async (path: string) => {
    setLoadingRaw(true)
    setRawError(null)
    try {
      const result = await fetchRawGistdaEndpoint(path)
      setRawResult(result)
    } catch (err) {
      setRawError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเรียก API สดได้ (แสดงข้อมูลจากแคชแทน)'
      )
      setRawResult(null)
    } finally {
      setLoadingRaw(false)
    }
  }, [])

  useEffect(() => {
    if (inspectSource === 'gistda') {
      void loadRawEndpoint(gistdaEndpointPath)
    }
  }, [inspectSource, gistdaEndpointPath, loadRawEndpoint])

  const selectedAmphoeObj = dataset.amphoes.find(
    (a) => a.ap_idn === effectiveAmphoeId
  )
  const selectedTambonObj = selection.tambonId
    ? dataset.tambons.find((t) => t.tb_idn === selection.tambonId)
    : undefined

  const filteredJsonPayload = useMemo(() => {
    if (inspectSource === 'cmuccdc') {
      const matched = selection.tambonId
        ? groundSensors.filter((s) => s.tambonCode === selection.tambonId)
        : selection.amphoeId
          ? groundSensors.filter((s) => s.amphoeCode === selection.amphoeId)
          : groundSensors
      return {
        apiCalled: `${ENV.cmuccdc.apiBaseUrl}/stations`,
        note: 'คัดกรองพิกัดด้วย Point-in-Polygon กับขอบเขต GeoJSON ศรีสะเกษ (ตัดจุดซ้ำชื่อจังหวัดอื่นออก)',
        count: matched.length,
        data: matched,
      }
    }

    if (inspectSource === 'open-meteo') {
      return {
        apiCalled: activeApiUrl,
        model: 'Copernicus CAMS Global Atmospheric Composition',
        data: openMeteo,
      }
    }

    const meta = {
      apiCalled: activeApiUrl,
      methodology: 'GISTDA Satellite (Himawari AOD) + Meteorology Model',
      source: rawResult ? 'live-gistda' : dataset.source,
      health: dataset.health,
      datetimeThai: dataset.datetimeThai,
    }

    if (inspectLevel === 'province') {
      return {
        ...meta,
        filterApplied: `pv_idn === ${ENV.province.code} (จังหวัด${ENV.province.nameTh})`,
        data: dataset.province,
      }
    }

    if (inspectLevel === 'amphoe') {
      const rows = selection.amphoeId
        ? dataset.amphoes.filter((a) => a.ap_idn === selection.amphoeId)
        : dataset.amphoes
      return {
        ...meta,
        filterApplied: selection.amphoeId
          ? `ap_idn === ${selection.amphoeId} (อ.${selectedAmphoeObj?.ap_tn ?? ''})`
          : `ทุกอำเภอในจังหวัด${ENV.province.nameTh} (pv_idn === ${ENV.province.code})`,
        count: rows.length,
        data: rows,
      }
    }

    const tambonRows = selection.tambonId
      ? dataset.tambons.filter((t) => t.tb_idn === selection.tambonId)
      : dataset.tambons.filter((t) => t.ap_idn === effectiveAmphoeId)

    return {
      ...meta,
      filterApplied: selection.tambonId
        ? `tb_idn === ${selection.tambonId} (ต.${selectedTambonObj?.tb_tn ?? ''})`
        : `ap_idn === ${effectiveAmphoeId} (ทุกตำบลใน อ.${selectedAmphoeObj?.ap_tn ?? ''})`,
      count: tambonRows.length,
      data: tambonRows,
    }
  }, [
    inspectSource,
    activeApiUrl,
    groundSensors,
    openMeteo,
    rawResult,
    dataset,
    inspectLevel,
    selection.amphoeId,
    selection.tambonId,
    effectiveAmphoeId,
    selectedAmphoeObj,
    selectedTambonObj,
  ])

  const displayedJson = useMemo(() => {
    if (inspectSource === 'gistda' && scopeMode === 'raw' && rawResult) {
      return rawResult.payload
    }
    return filteredJsonPayload
  }, [inspectSource, scopeMode, rawResult, filteredJsonPayload])

  const formattedJsonText = useMemo(
    () => JSON.stringify(displayedJson, null, 2),
    [displayedJson]
  )

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopiedKey(key)
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr))
    }, 1800)
  }

  const allEndpoints = [
    {
      id: 'ep-prov',
      label: `GISTDA จังหวัด (${ENV.province.nameTh} pv_idn=${ENV.province.code})`,
      url: `${GISTDA_BASE_URL}/getPm25byProvince`,
    },
    {
      id: 'ep-amp',
      label: `GISTDA อำเภอทั้งหมด (${dataset.amphoes.length} อำเภอ)`,
      url: `${GISTDA_BASE_URL}/getPm25byAmphoe?pv_idn=${ENV.province.code}`,
    },
    {
      id: 'ep-tb',
      label: `GISTDA ตำบล อ.${selectedAmphoeObj?.ap_tn ?? ''} (ap_idn=${effectiveAmphoeId})`,
      url: `${GISTDA_BASE_URL}/getPm25byTambon?ap_idn=${effectiveAmphoeId}`,
    },
    {
      id: 'ep-cmuccdc',
      label: 'CMUCCDC DustBoy Station Registry (ทั่วประเทศ → กรอง GIS)',
      url: `${ENV.cmuccdc.apiBaseUrl}/stations`,
    },
    {
      id: 'ep-openmeteo',
      label: 'Open-Meteo Copernicus CAMS (เทียบโมเดล + 48h Trend)',
      url: openMeteo?.apiUrl ?? `${ENV.openMeteo.apiBaseUrl}/air-quality`,
    },
    {
      id: 'ep-geo-amp',
      label: `GeoJSON ขอบเขตอำเภอ (${dataset.amphoes.length} อำเภอ)`,
      url: `${window.location.origin}${ENV.geojson.districtsUrl}`,
    },
    {
      id: 'ep-geo-tb',
      label: `GeoJSON ขอบเขตตำบล (${dataset.tambons.length} ตำบล)`,
      url: `${window.location.origin}${ENV.geojson.subdistrictsUrl}`,
    },
  ]

  const jsonSizeKb = (new Blob([formattedJsonText]).size / 1024).toFixed(1)

  return (
    <main className="page-container">
      <section className="json-header-card">
        <div className="json-header-top">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <Code2 size={20} color="#0284c7" />
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                ตรวจสอบโครงสร้าง JSON, Data Health และ API Endpoints
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              ตรวจสอบ API URL จริงของแต่ละแหล่งข้อมูล (GISTDA, CMUCCDC DustBoy, Open-Meteo CAMS) พร้อมผลตรวจความถูกต้องของข้อมูล
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div className="level-tabs" role="tablist" aria-label="เลือกแหล่งข้อมูล API">
              <button
                type="button"
                className={`level-tab ${inspectSource === 'gistda' ? 'active' : ''}`}
                onClick={() => setInspectSource('gistda')}
              >
                GISTDA API
              </button>
              <button
                type="button"
                className={`level-tab ${inspectSource === 'cmuccdc' ? 'active' : ''}`}
                onClick={() => setInspectSource('cmuccdc')}
              >
                DustBoy ({groundSensors.length - 1})
              </button>
              <button
                type="button"
                className={`level-tab ${inspectSource === 'open-meteo' ? 'active' : ''}`}
                onClick={() => setInspectSource('open-meteo')}
              >
                Open-Meteo CAMS
              </button>
            </div>

            {inspectSource === 'gistda' && (
              <div className="level-tabs" role="tablist" aria-label="เลือกระดับ GISTDA">
                <button
                  type="button"
                  className={`level-tab ${inspectLevel === 'province' ? 'active' : ''}`}
                  onClick={() => setInspectLevel('province')}
                >
                  จังหวัด
                </button>
                <button
                  type="button"
                  className={`level-tab ${inspectLevel === 'amphoe' ? 'active' : ''}`}
                  onClick={() => setInspectLevel('amphoe')}
                >
                  อำเภอ
                </button>
                <button
                  type="button"
                  className={`level-tab ${inspectLevel === 'tambon' ? 'active' : ''}`}
                  onClick={() => setInspectLevel('tambon')}
                >
                  ตำบล
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Clean inline area filter for JSON inspection */}
        <div className="json-area-selectors">
          <select
            className="filter-select"
            style={{ width: 'auto', minWidth: '210px', height: '35px', fontSize: '0.82rem' }}
            aria-label="เลือกอำเภอสำหรับดู JSON"
            value={selection.amphoeId ?? ''}
            onChange={(e) =>
              onChangeSelection({
                ...selection,
                amphoeId: e.target.value ? Number(e.target.value) : null,
                tambonId: null,
              })
            }
          >
            <option value="">ทุกอำเภอในศรีสะเกษ (22 อำเภอ)</option>
            {[...dataset.amphoes]
              .sort((a, b) => a.ap_tn.localeCompare(b.ap_tn, 'th'))
              .map((a) => (
                <option key={a.ap_idn} value={a.ap_idn}>
                  อ.{a.ap_tn} ({a.ap_idn})
                </option>
              ))}
          </select>

          <select
            className="filter-select"
            style={{ width: 'auto', minWidth: '210px', height: '35px', fontSize: '0.82rem' }}
            aria-label="เลือกตำบลสำหรับดู JSON"
            value={selection.tambonId ?? ''}
            onChange={(e) => {
              const tbId = e.target.value ? Number(e.target.value) : null
              const tbObj = tbId
                ? dataset.tambons.find((t) => t.tb_idn === tbId)
                : undefined
              onChangeSelection({
                ...selection,
                amphoeId: tbObj ? tbObj.ap_idn : selection.amphoeId,
                tambonId: tbId,
              })
            }}
          >
            <option value="">
              {selection.amphoeId
                ? `ทุกตำบลใน อ.${selectedAmphoeObj?.ap_tn ?? ''}`
                : 'ทุกตำบล (เลือกเฉพาะตำบลได้)'}
            </option>
            {(selection.amphoeId
              ? dataset.tambons.filter((t) => t.ap_idn === selection.amphoeId)
              : dataset.tambons
            )
              .slice()
              .sort((a, b) => a.tb_tn.localeCompare(b.tb_tn, 'th'))
              .map((t) => (
                <option key={t.tb_idn} value={t.tb_idn}>
                  ต.{t.tb_tn} ({t.tb_idn})
                </option>
              ))}
          </select>
        </div>

        <div className="api-url-box">
          <div className="api-url-main">
            <span className="http-method-badge">GET</span>
            <code className="api-url-code" data-testid="active-api-url">
              {activeApiUrl}
            </code>
          </div>
          <div className="api-url-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleCopy('main-url', activeApiUrl)}
            >
              {copiedKey === 'main-url' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'main-url' ? 'คัดลอก URL แล้ว' : 'คัดลอก URL'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                void handleCopy('curl', `curl -s "${activeApiUrl}"`)
              }
            >
              {copiedKey === 'curl' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'curl' ? 'คัดลอก curl แล้ว' : 'คัดลอก curl'}
            </button>
            <a
              href={activeApiUrl}
              target="_blank"
              rel="noreferrer"
              className="btn"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} />
              เปิดลิงก์
            </a>
          </div>
        </div>

        <div className="json-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            {inspectSource === 'gistda' && (
              <div className="level-tabs">
                <button
                  type="button"
                  className={`level-tab ${scopeMode === 'filtered' ? 'active' : ''}`}
                  onClick={() => setScopeMode('filtered')}
                >
                  เฉพาะพื้นที่ที่เลือก
                </button>
                <button
                  type="button"
                  className={`level-tab ${scopeMode === 'raw' ? 'active' : ''}`}
                  onClick={() => setScopeMode('raw')}
                >
                  Raw Response จาก API
                </button>
              </div>
            )}

            {inspectSource === 'gistda' && rawResult && (
              <span className="status-pill live">
                HTTP 200 • {rawResult.durationMs} ms
              </span>
            )}
            {inspectSource === 'gistda' && rawError && (
              <span className="status-pill fallback">{rawError}</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              ขนาด {jsonSizeKb} KB
            </span>
            {inspectSource === 'gistda' && (
              <button
                type="button"
                className="btn"
                disabled={loadingRaw}
                onClick={() => void loadRawEndpoint(gistdaEndpointPath)}
              >
                <RefreshCw size={14} className={loadingRaw ? 'spin' : ''} />
                ทดสอบยิง API สด
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => void handleCopy('json-body', formattedJsonText)}
            >
              {copiedKey === 'json-body' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'json-body' ? 'คัดลอก JSON แล้ว' : 'คัดลอก JSON'}
            </button>
          </div>
        </div>
      </section>

      <div className="json-layout-grid">
        <section className="json-viewer-card" aria-label="ผลลัพธ์โครงสร้าง JSON">
          <div className="json-viewer-header">
            <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
              {inspectSource === 'gistda' && scopeMode === 'raw'
                ? `Raw JSON Response (${gistdaEndpointPath})`
                : `Validated & Filtered JSON (${inspectSource.toUpperCase()})`}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              application/json; charset=utf-8
            </span>
          </div>
          <pre className="json-pre">
            <code>{formattedJsonText}</code>
          </pre>
        </section>

        <aside className="json-side-column">
          {/* Data Health Card */}
          <div className="json-side-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.55rem' }}>
              <ShieldCheck size={16} color="#059669" />
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                รายงานตรวจสอบคุณภาพข้อมูล (Data Health)
              </h3>
            </div>
            <div className="schema-list">
              <div className="schema-row">
                <code className="schema-key">อำเภอที่ผ่านเกณฑ์</code>
                <span className="schema-desc">{dataset.health.validAmphoes} / 22 อำเภอ</span>
              </div>
              <div className="schema-row">
                <code className="schema-key">ตำบลที่ผ่านเกณฑ์</code>
                <span className="schema-desc">{dataset.health.validTambons} / 206 ตำบล</span>
              </div>
              <div className="schema-row">
                <code className="schema-key">ค่าผิดปกติที่ตัดออก</code>
                <span className="schema-desc">{dataset.health.invalidRecordsSkipped} รายการ</span>
              </div>
              <div className="schema-row">
                <code className="schema-key">ความสดของข้อมูล</code>
                <span className="schema-desc">
                  อายุ {dataset.health.dataAgeMinutes} นาที ({dataset.health.isStale ? 'Stale > 2 ชม.' : 'ปกติ'})
                </span>
              </div>
            </div>
          </div>

          <div className="json-side-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
              <Server size={16} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                รายการ API URLs ทั้งหมดที่ใช้
              </h3>
            </div>
            <div className="endpoint-list">
              {allEndpoints.map((ep) => (
                <div key={ep.id} className="endpoint-item">
                  <div className="endpoint-item-label">{ep.label}</div>
                  <div className="endpoint-item-row">
                    <code className="endpoint-item-url">{ep.url}</code>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.74rem', flexShrink: 0 }}
                      onClick={() => void handleCopy(ep.id, ep.url)}
                    >
                      {copiedKey === ep.id ? <Check size={12} /> : <Copy size={12} />}
                      {copiedKey === ep.id ? 'แล้ว' : 'คัดลอก'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="json-side-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
              <Database size={16} color="#0d9488" />
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                คำอธิบายโครงสร้าง Field
              </h3>
            </div>
            <div className="schema-list">
              {SCHEMA_FIELDS.map((f) => (
                <div key={f.key} className="schema-row">
                  <code className="schema-key">{f.key}</code>
                  <span className="schema-desc">{f.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </main>
  )
}
