import { MapPin, RotateCcw, Search } from 'lucide-react'
import { ENV } from '../config/env'
import type { AmphoePm25, LocationSelection, TambonPm25 } from '../types/pm25'

interface LocationFilterBarProps {
  amphoes: AmphoePm25[]
  tambons: TambonPm25[]
  selection: LocationSelection
  onChange: (next: LocationSelection) => void
  showSearch?: boolean
}

export function LocationFilterBar({
  amphoes,
  tambons,
  selection,
  onChange,
  showSearch = true,
}: LocationFilterBarProps) {
  const sortedAmphoes = [...amphoes].sort((a, b) =>
    a.ap_tn.localeCompare(b.ap_tn, 'th')
  )

  const filteredTambons = (
    selection.amphoeId
      ? tambons.filter((t) => t.ap_idn === selection.amphoeId)
      : tambons
  ).sort((a, b) => a.tb_tn.localeCompare(b.tb_tn, 'th'))

  const handleAmphoeChange = (val: string) => {
    const amphoeId = val ? Number(val) : null
    onChange({
      ...selection,
      amphoeId,
      tambonId: null,
    })
  }

  const handleTambonChange = (val: string) => {
    if (!val) {
      onChange({ ...selection, tambonId: null })
      return
    }
    const tambonId = Number(val)
    const found = tambons.find((t) => t.tb_idn === tambonId)
    onChange({
      ...selection,
      amphoeId: found ? found.ap_idn : selection.amphoeId,
      tambonId,
    })
  }

  const hasFilters =
    selection.amphoeId !== null ||
    selection.tambonId !== null ||
    selection.searchQuery.trim() !== ''

  return (
    <section className="filter-bar" aria-label="ตัวกรองพื้นที่จังหวัดศรีสะเกษ">
      <div className="filter-bar-inner">
        <div className="filter-field">
          <label className="filter-label" htmlFor="select-province">
            <MapPin size={13} /> จังหวัด
          </label>
          <select
            id="select-province"
            className="filter-select"
            disabled
            value={String(ENV.province.code)}
          >
            <option value={String(ENV.province.code)}>
              {ENV.province.nameTh} ({ENV.province.nameEn})
            </option>
          </select>
        </div>

        <div className="filter-field">
          <label className="filter-label" htmlFor="select-amphoe">
            อำเภอ ({sortedAmphoes.length})
          </label>
          <select
            id="select-amphoe"
            className="filter-select"
            value={selection.amphoeId ?? ''}
            onChange={(e) => handleAmphoeChange(e.target.value)}
          >
            <option value="">ทุกอำเภอในศรีสะเกษ (22 อำเภอ)</option>
            {sortedAmphoes.map((a) => (
              <option key={a.ap_idn} value={a.ap_idn}>
                อ.{a.ap_tn}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label className="filter-label" htmlFor="select-tambon">
            ตำบล ({filteredTambons.length})
          </label>
          <select
            id="select-tambon"
            className="filter-select"
            value={selection.tambonId ?? ''}
            onChange={(e) => handleTambonChange(e.target.value)}
          >
            <option value="">
              {selection.amphoeId
                ? `ทุกตำบลในอำเภอนี้ (${filteredTambons.length} ตำบล)`
                : `ทุกตำบลในศรีสะเกษ (${filteredTambons.length} ตำบล)`}
            </option>
            {filteredTambons.map((t) => (
              <option key={t.tb_idn} value={t.tb_idn}>
                ต.{t.tb_tn} {!selection.amphoeId ? `(อ.${t.ap_tn})` : ''}
              </option>
            ))}
          </select>
        </div>

        {showSearch && (
          <div className="filter-field">
            <label className="filter-label" htmlFor="search-location">
              <Search size={13} /> ค้นหาชื่ออำเภอ / ตำบล
            </label>
            <input
              id="search-location"
              type="text"
              className="filter-input"
              placeholder="พิมพ์ชื่อ เช่น เมืองศรีสะเกษ, กันทรลักษ์..."
              value={selection.searchQuery}
              onChange={(e) =>
                onChange({ ...selection, searchQuery: e.target.value })
              }
            />
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn"
            style={{ height: '38px', width: '100%' }}
            disabled={!hasFilters}
            onClick={() =>
              onChange({ amphoeId: null, tambonId: null, searchQuery: '' })
            }
          >
            <RotateCcw size={14} />
            รีเซ็ตพื้นที่
          </button>
        </div>
      </div>
    </section>
  )
}
