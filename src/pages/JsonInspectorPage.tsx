import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check,
  Code2,
  Copy,
  Database,
  ExternalLink,
  RefreshCw,
  Server,
} from 'lucide-react'
import { ENV } from '../config/env'
import {
  fetchRawGistdaEndpoint,
  GISTDA_BASE_URL,
  type RawEndpointResult,
} from '../services/gistdaService'
import type {
  AdminLevel,
  LocationSelection,
  SisaketDataset,
} from '../types/pm25'

interface JsonInspectorPageProps {
  dataset: SisaketDataset
  selection: LocationSelection
}

type JsonScopeMode = 'filtered' | 'raw'

const SCHEMA_FIELDS = [
  { key: 'pv_idn', desc: 'รหัสจังหวัดตามกรมการปกครอง (ศรีสะเกษ = 33)' },
  { key: 'ap_idn', desc: 'รหัสอำเภอ 4 หลัก (เช่น 3301 = เมืองศรีสะเกษ)' },
  { key: 'tb_idn', desc: 'รหัสตำบล 6 หลัก (เช่น 330101 = เมืองเหนือ)' },
  { key: 'pm25', desc: 'ค่า PM2.5 รายชั่วโมงล่าสุดจาก GISTDA (µg/m³)' },
  { key: 'pm25Avg24hr', desc: 'ค่าเฉลี่ย PM2.5 ย้อนหลัง 24 ชั่วโมง (µg/m³)' },
  { key: 'dt', desc: 'วัน-เวลาของข้อมูลในรูปแบบ ISO UTC Timestamp' },
  { key: 'datetimeThai', desc: 'วัน-เวลาภาษาไทยที่แสดงบนระบบเช็คฝุ่น' },
]

export function JsonInspectorPage({
  dataset,
  selection,
}: JsonInspectorPageProps) {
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

  // Auto-align level when user picks an Amphoe or Tambon in the filter bar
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

  const endpointPath = useMemo(() => {
    if (inspectLevel === 'province') return 'getPm25byProvince'
    if (inspectLevel === 'amphoe')
      return `getPm25byAmphoe?pv_idn=${ENV.province.code}`
    return `getPm25byTambon?ap_idn=${effectiveAmphoeId}`
  }, [inspectLevel, effectiveAmphoeId])

  const fullApiUrl = `${GISTDA_BASE_URL}/${endpointPath}`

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
    void loadRawEndpoint(endpointPath)
  }, [endpointPath, loadRawEndpoint])

  const selectedAmphoeObj = dataset.amphoes.find(
    (a) => a.ap_idn === effectiveAmphoeId
  )
  const selectedTambonObj = selection.tambonId
    ? dataset.tambons.find((t) => t.tb_idn === selection.tambonId)
    : undefined

  // Build clean filtered JSON matching selected area
  const filteredJsonPayload = useMemo(() => {
    const meta = {
      apiCalled: fullApiUrl,
      source: rawResult ? 'live-gistda' : dataset.source,
      datetimeThai: dataset.datetimeThai,
      datetimeEng: dataset.datetimeEng,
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
    fullApiUrl,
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
    if (scopeMode === 'raw' && rawResult) {
      return rawResult.payload
    }
    return filteredJsonPayload
  }, [scopeMode, rawResult, filteredJsonPayload])

  const formattedJsonText = useMemo(
    () => JSON.stringify(displayedJson, null, 2),
    [displayedJson]
  )

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr))
      }, 1800)
    } catch {
      // Fallback for non-HTTPS clipboard restrictions
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr))
      }, 1800)
    }
  }

  const allEndpoints = [
    {
      id: 'ep-prov',
      label: `PM2.5 ระดับจังหวัด (กรอง${ENV.province.nameTh} pv_idn=${ENV.province.code})`,
      url: `${GISTDA_BASE_URL}/getPm25byProvince`,
    },
    {
      id: 'ep-amp',
      label: `PM2.5 ระดับอำเภอทั้งหมดใน${ENV.province.nameTh} (${dataset.amphoes.length} อำเภอ)`,
      url: `${GISTDA_BASE_URL}/getPm25byAmphoe?pv_idn=${ENV.province.code}`,
    },
    {
      id: 'ep-tb',
      label: `PM2.5 ระดับตำบลใน อ.${selectedAmphoeObj?.ap_tn ?? ''} (ap_idn=${effectiveAmphoeId})`,
      url: `${GISTDA_BASE_URL}/getPm25byTambon?ap_idn=${effectiveAmphoeId}`,
    },
    {
      id: 'ep-geo-amp',
      label: `GeoJSON ขอบเขตอำเภอ จ.${ENV.province.nameTh} (${dataset.amphoes.length} อำเภอ)`,
      url: `${window.location.origin}${ENV.geojson.districtsUrl}`,
    },
    {
      id: 'ep-geo-tb',
      label: `GeoJSON ขอบเขตตำบล จ.${ENV.province.nameTh} (${dataset.tambons.length} ตำบล)`,
      url: `${window.location.origin}${ENV.geojson.subdistrictsUrl}`,
    },
  ]

  const jsonSizeKb = (new Blob([formattedJsonText]).size / 1024).toFixed(1)

  return (
    <main className="page-container">
      {/* Header & Level Selector */}
      <section className="json-header-card">
        <div className="json-header-top">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <Code2 size={20} color="#0284c7" />
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                ตรวจสอบโครงสร้าง JSON และ API Endpoint (GISTDA)
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              แสดง URL จริงที่ระบบเรียกไปยัง GISTDA REST API ตามพื้นที่ที่เลือก (จังหวัด / อำเภอ / ตำบล) พร้อมคัดลอกไปใช้งานต่อได้ทันที
            </p>
          </div>

          <div className="level-tabs" role="tablist" aria-label="เลือกระดับ API">
            <button
              type="button"
              className={`level-tab ${inspectLevel === 'province' ? 'active' : ''}`}
              onClick={() => setInspectLevel('province')}
            >
              ระดับจังหวัด
            </button>
            <button
              type="button"
              className={`level-tab ${inspectLevel === 'amphoe' ? 'active' : ''}`}
              onClick={() => setInspectLevel('amphoe')}
            >
              ระดับอำเภอ
            </button>
            <button
              type="button"
              className={`level-tab ${inspectLevel === 'tambon' ? 'active' : ''}`}
              onClick={() => setInspectLevel('tambon')}
            >
              ระดับตำบล
            </button>
          </div>
        </div>

        {/* Active API URL Banner */}
        <div className="api-url-box">
          <div className="api-url-main">
            <span className="http-method-badge">GET</span>
            <code className="api-url-code" data-testid="active-api-url">
              {fullApiUrl}
            </code>
          </div>
          <div className="api-url-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleCopy('main-url', fullApiUrl)}
            >
              {copiedKey === 'main-url' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'main-url' ? 'คัดลอก URL แล้ว' : 'คัดลอก URL'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                void handleCopy('curl', `curl -s "${fullApiUrl}"`)
              }
            >
              {copiedKey === 'curl' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'curl' ? 'คัดลอก curl แล้ว' : 'คัดลอก curl'}
            </button>
            <a
              href={fullApiUrl}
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

        {/* Status & Mode Controls */}
        <div className="json-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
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

            {rawResult && (
              <span className="status-pill live">
                HTTP 200 • {rawResult.durationMs} ms
              </span>
            )}
            {rawError && (
              <span className="status-pill fallback">{rawError}</span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              ขนาด {jsonSizeKb} KB
            </span>
            <button
              type="button"
              className="btn"
              disabled={loadingRaw}
              onClick={() => void loadRawEndpoint(endpointPath)}
            >
              <RefreshCw size={14} className={loadingRaw ? 'spin' : ''} />
              ทดสอบยิง API สด
            </button>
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

      {/* Main Split: JSON Viewer + Endpoint Directory & Schema */}
      <div className="json-layout-grid">
        <section className="json-viewer-card" aria-label="ผลลัพธ์โครงสร้าง JSON">
          <div className="json-viewer-header">
            <span style={{ fontWeight: 700, fontSize: '0.86rem' }}>
              {scopeMode === 'raw'
                ? `Raw JSON Response (${endpointPath})`
                : 'Filtered JSON ตามพื้นที่จังหวัดศรีสะเกษที่เลือก'}
            </span>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              {inspectLevel === 'tambon' && selection.amphoeId === null
                ? `แสดงตัวอย่าง อ.${selectedAmphoeObj?.ap_tn ?? ''} (เลือกอำเภอจากตัวกรองด้านบนเพื่อเปลี่ยน)`
                : 'application/json; charset=utf-8'}
            </span>
          </div>
          <pre className="json-pre">
            <code>{formattedJsonText}</code>
          </pre>
        </section>

        <aside className="json-side-column">
          {/* Quick Copy All Endpoints */}
          <div className="json-side-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
              <Server size={16} color="#0284c7" />
              <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
                รายการ API URLs ที่ใช้ในระบบ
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

          {/* Field Schema Reference */}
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
