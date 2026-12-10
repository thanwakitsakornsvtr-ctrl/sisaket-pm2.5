import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCitizenGuidance, getAqiLevel, getContinuousPm25Color } from '../src/utils/aqi.ts'
import {
  buildHashRoute,
  canAccessPage,
  parseHashRoute,
  resolveAccessiblePage,
} from '../src/utils/urlState.ts'
import {
  buildAmphoeTooltipHtml,
  escapeHtml,
} from '../src/features/map/utils/mapTooltips.ts'

test('getAqiLevel maps PM2.5 boundary values accurately', () => {
  assert.equal(getAqiLevel(0).key, 'very-good')
  assert.equal(getAqiLevel(15.0).key, 'very-good')
  assert.equal(getAqiLevel(15.1).key, 'good')
  assert.equal(getAqiLevel(25.0).key, 'good')
  assert.equal(getAqiLevel(25.1).key, 'moderate')
  assert.equal(getAqiLevel(37.5).key, 'moderate')
  assert.equal(getAqiLevel(37.6).key, 'sensitive')
  assert.equal(getAqiLevel(75.0).key, 'sensitive')
  assert.equal(getAqiLevel(75.1).key, 'unhealthy')
})

test('urlState parses and builds hash routes with query parameters', () => {
  const parsed = parseHashRoute('#/map?amphoe=3301&tambon=330101')
  assert.equal(parsed.page, 'map')
  assert.deepEqual(parsed.params, { amphoe: '3301', tambon: '330101' })

  const gistdaParsed = parseHashRoute('#/gistda-history?level=amphoe&area=3301&range=48h')
  assert.equal(gistdaParsed.page, 'gistda-history')
  assert.deepEqual(gistdaParsed.params, { level: 'amphoe', area: '3301', range: '48h' })

  const gistdaMapParsed = parseHashRoute('#/gistda-map-history?range=24h')
  assert.equal(gistdaMapParsed.page, 'gistda-map-history')
  assert.deepEqual(gistdaMapParsed.params, { range: '24h' })

  const built = buildHashRoute('public', { area: '330101', empty: null })
  assert.equal(built, '#/public?area=330101')

  const fallback = parseHashRoute('#/unknown-route')
  assert.equal(fallback.page, 'public')
})

test('Role-isolation guards restrict admin and json inspector to admin role', () => {
  const officer = {
    id: 2,
    username: 'officer',
    role: 'user' as const,
    fullName: 'เจ้าหน้าที่',
    organization: 'สสอ.',
  }
  const admin = { ...officer, id: 1, username: 'admin', role: 'admin' as const }

  assert.equal(canAccessPage('public', null), true)
  assert.equal(canAccessPage('methodology', null), true)
  assert.equal(canAccessPage('map', null), false)
  assert.equal(canAccessPage('gistda-history', null), false)
  assert.equal(canAccessPage('gistda-map-history', null), false)
  assert.equal(canAccessPage('map', officer), true)
  assert.equal(canAccessPage('gistda-history', officer), true)
  assert.equal(canAccessPage('gistda-map-history', officer), true)
  assert.equal(canAccessPage('gistda-history', admin), true)
  assert.equal(canAccessPage('gistda-map-history', admin), true)
  assert.equal(canAccessPage('admin', officer), false)
  assert.equal(canAccessPage('json', officer), false)
  assert.equal(canAccessPage('admin', admin), true)
  assert.equal(canAccessPage('json', admin), true)

  const officerAdminCheck = resolveAccessiblePage('admin', officer)
  assert.equal(officerAdminCheck.restricted, true)
  const adminCheck = resolveAccessiblePage('admin', admin)
  assert.equal(adminCheck.restricted, false)
})

test('escapeHtml neutralizes HTML injection in Leaflet tooltips', () => {
  const dirty = '<img src=x onerror="alert(1)">'
  const clean = escapeHtml(dirty)
  assert.equal(clean.includes('<'), false)
  assert.equal(clean.includes('>'), false)

  const html = buildAmphoeTooltipHtml({
    nameTh: dirty,
    nameEn: 'Test',
    code: '3301',
    pmVal: 28.4,
    avg24: 26.1,
    aqi: getAqiLevel(28.4),
    sensorCount: 2,
  })
  assert.equal(html.includes('<img'), false)
  assert.equal(html.includes('28.4 µg/m³'), true)
})

test('buildCitizenGuidance returns 5 citizen groups for each AQI tier', () => {
  const samples = [
    { pm: 10, expectedKey: 'very-good', expectedLevel: 'safe' },
    { pm: 20, expectedKey: 'good', expectedLevel: 'safe' },
    { pm: 30, expectedKey: 'moderate', expectedLevel: 'caution' },
    { pm: 55, expectedKey: 'sensitive', expectedLevel: 'alert' },
    { pm: 95, expectedKey: 'unhealthy', expectedLevel: 'alert' },
  ] as const

  for (const s of samples) {
    const res = buildCitizenGuidance(s.pm)
    assert.equal(res.level.key, s.expectedKey)
    assert.equal(res.groups.length, 5)
    assert.equal(res.groups[1].level, s.expectedLevel)
  }
})

test('buildCitizenGuidance adapts advice to morning, afternoon, evening, and night slots', () => {
  const morning = buildCitizenGuidance(30, { hour: 7 })
  assert.equal(morning.timeSlot, 'morning')
  assert.match(morning.groups[1].action, /เช้า/)

  const afternoon = buildCitizenGuidance(30, { hour: 13 })
  assert.equal(afternoon.timeSlot, 'afternoon')
  assert.doesNotMatch(afternoon.groups[1].action, /เช้าตรู่/)

  const evening = buildCitizenGuidance(30, { hour: 17 })
  assert.equal(evening.timeSlot, 'evening')
  assert.match(evening.groups[1].action, /เย็น/)
  assert.doesNotMatch(evening.groups[1].action, /เช้า/)

  const night = buildCitizenGuidance(55, { hour: 22 })
  assert.equal(night.timeSlot, 'night')
  assert.doesNotMatch(night.groups[1].action, /เข้าแถว|เช้า/)
})

test('getContinuousPm25Color interpolates smooth RGB density colors', () => {
  assert.equal(getContinuousPm25Color(0), 'rgb(56, 189, 248)')
  assert.equal(getContinuousPm25Color(37.5), 'rgb(251, 146, 60)')
  assert.equal(getContinuousPm25Color(120), 'rgb(153, 27, 27)')
})
