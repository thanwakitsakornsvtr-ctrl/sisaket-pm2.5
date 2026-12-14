import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCitizenGuidance, getAqiLevel, getContinuousPm25Color } from '../src/utils/aqi.ts'
import {
  buildHashRoute,
  canAccessPage,
  getDefaultWorkspacePage,
  parseHashRoute,
  parseMapRouteParams,
  resolveAccessiblePage,
} from '../src/utils/urlState.ts'
import {
  buildAmphoeTooltipHtml,
  buildHotspotTooltipHtml,
  escapeHtml,
} from '../src/features/map/utils/mapTooltips.ts'
import {
  buildHourlyCurveTicks,
  computeTimeAlignedX,
} from '../src/utils/hourlyChart.ts'
import {
  filterHotspotsByWindow,
  formatHotspotThaiTime,
  interpretHotspotConfidence,
  interpretHotspotFrp,
} from '../src/utils/hotspot.ts'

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

  const gistdaMapLegacy = parseHashRoute('#/gistda-map-history?range=24h&dt=2026-12-10T12%3A00%3A00.000Z')
  assert.equal(gistdaMapLegacy.page, 'map')
  assert.deepEqual(gistdaMapLegacy.params, {
    range: '24h',
    dt: '2026-12-10T12:00:00.000Z',
    source: 'gistda',
    mode: 'history',
  })

  const mapState = parseMapRouteParams(gistdaMapLegacy.params)
  assert.deepEqual(mapState, {
    source: 'gistda',
    mode: 'history',
    range: '24h',
    dt: '2026-12-10T12:00:00.000Z',
  })

  const liveMapState = parseMapRouteParams({ amphoe: '3301' })
  assert.deepEqual(liveMapState, {
    source: 'all',
    mode: 'live',
    range: '48h',
    dt: '',
  })

  const built = buildHashRoute('public', { area: '330101', empty: null })
  assert.equal(built, '#/public?area=330101')

  const fallback = parseHashRoute('#/unknown-route')
  assert.equal(fallback.page, 'public')
})

test('Role-isolation guards separate officer workspace and admin maintenance portal', () => {
  const officer = {
    id: 2,
    username: 'officer',
    role: 'user' as const,
    fullName: 'เจ้าหน้าที่',
    organization: 'สสอ.',
  }
  const admin = { ...officer, id: 1, username: 'admin', role: 'admin' as const }

  assert.equal(getDefaultWorkspacePage(officer), 'overview')
  assert.equal(getDefaultWorkspacePage(admin), 'admin')

  // Public routes remain accessible
  assert.equal(canAccessPage('public', null), true)
  assert.equal(canAccessPage('manual', null), true)
  assert.equal(canAccessPage('methodology', null), true)
  assert.equal(canAccessPage('public', admin), true)

  // Officer operational pages: allowed for user, blocked for admin
  assert.equal(canAccessPage('map', null), false)
  assert.equal(canAccessPage('agency-manual', null), false)
  assert.equal(canAccessPage('gistda-history', null), false)
  assert.equal(canAccessPage('overview', officer), true)
  assert.equal(canAccessPage('map', officer), true)
  assert.equal(canAccessPage('agency', officer), true)
  assert.equal(canAccessPage('agency-manual', officer), true)
  assert.equal(canAccessPage('gistda-history', officer), true)
  assert.equal(canAccessPage('overview', admin), false)
  assert.equal(canAccessPage('map', admin), false)
  assert.equal(canAccessPage('agency', admin), false)
  assert.equal(canAccessPage('agency-manual', admin), false)
  assert.equal(canAccessPage('gistda-history', admin), false)

  // Admin maintenance & dev tools: allowed for admin, blocked for officer
  assert.equal(canAccessPage('admin', officer), false)
  assert.equal(canAccessPage('json', officer), false)
  assert.equal(canAccessPage('admin', admin), true)
  assert.equal(canAccessPage('json', admin), true)

  const officerAdminCheck = resolveAccessiblePage('admin', officer)
  assert.equal(officerAdminCheck.restricted, true)
  assert.equal(officerAdminCheck.page, 'admin')

  const adminOfficerCheck = resolveAccessiblePage('overview', admin)
  assert.equal(adminOfficerCheck.restricted, true)
  assert.equal(adminOfficerCheck.page, 'overview')

  const adminCheck = resolveAccessiblePage('admin', admin)
  assert.equal(adminCheck.restricted, false)
  assert.equal(adminCheck.page, 'admin')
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

test('interpretHotspotFrp and interpretHotspotConfidence map NASA FIRMS levels accurately', () => {
  assert.equal(interpretHotspotFrp(null).key, 'unknown')
  assert.equal(interpretHotspotFrp(2.4).key, 'low')
  assert.equal(interpretHotspotFrp(12.0).key, 'moderate')
  assert.equal(interpretHotspotFrp(35.0).key, 'high')
  assert.equal(interpretHotspotFrp(75.5).key, 'extreme')

  assert.equal(interpretHotspotConfidence('l').key, 'low')
  assert.equal(interpretHotspotConfidence('n').key, 'nominal')
  assert.equal(interpretHotspotConfidence('h').key, 'high')
  assert.equal(interpretHotspotConfidence('25').key, 'low')
  assert.equal(interpretHotspotConfidence('65').key, 'nominal')
  assert.equal(interpretHotspotConfidence('90').key, 'high')
  assert.equal(interpretHotspotConfidence('').key, 'unknown')

  const tooltip = buildHotspotTooltipHtml({
    id: 'h-1',
    acq_date: '2026-12-10',
    acq_time: '0615',
    acq_datetime: '2026-12-10T06:15:00Z',
    lat: 15.1234,
    lng: 104.5678,
    confidence: 'n',
    frp: 14.2,
    satellite: 'N20',
    amphoe_code: '3301',
    amphoe_name_th: 'เมืองศรีสะเกษ',
    tambon_code: '',
    tambon_name_th: '',
  })
  assert.equal(tooltip.includes('14.2 MW'), true)
  assert.equal(tooltip.includes('ปานกลาง'), true)
  assert.equal(tooltip.includes('ปกติ (n)'), true)
  assert.equal(tooltip.includes('13:15 น.'), true)
  assert.equal(tooltip.includes('1–4 ชม.'), true)
})

test('formatHotspotThaiTime converts UTC to Thai time (+7) and filterHotspotsByWindow filters trailing hours', () => {
  const nowMs = Date.parse('2026-12-10T07:30:00Z') // 14:30 ICT
  const thai = formatHotspotThaiTime('2026-12-10', '0530', '2026-12-10T05:30:00Z', nowMs)
  assert.equal(thai.thaiDateTime, '10/12/2569 12:30 น.')
  assert.equal(thai.utcLabel, '05:30 UTC')
  assert.equal(thai.relativeTh, '~2 ชม. ที่แล้ว')

  const sample = [
    { acq_date: '2026-12-10', acq_time: '0530', acq_datetime: '2026-12-10T05:30:00Z' }, // 2h ago
    { acq_date: '2026-12-09', acq_time: '1930', acq_datetime: '2026-12-09T19:30:00Z' }, // 12h ago
    { acq_date: '2026-12-08', acq_time: '0730', acq_datetime: '2026-12-08T07:30:00Z' }, // 48h ago
    { acq_date: '2026-12-06', acq_time: '0730', acq_datetime: '2026-12-06T07:30:00Z' }, // 96h ago
  ]

  assert.equal(filterHotspotsByWindow(sample, '6h', nowMs).length, 1)
  assert.equal(filterHotspotsByWindow(sample, '12h', nowMs).length, 2)
  assert.equal(filterHotspotsByWindow(sample, '48h', nowMs).length, 3)
  assert.equal(filterHotspotsByWindow(sample, '72h', nowMs).length, 3)
  assert.equal(filterHotspotsByWindow(sample, 'all', nowMs).length, 4)
})

test('computeTimeAlignedX and buildHourlyCurveTicks keep X-axis strictly chronological and aligned to now', () => {
  const pts = [
    { time: '2026-12-09T12:00:00.000Z', pm25: 30, isForecast: false },
    { time: '2026-12-09T18:00:00.000Z', pm25: 35, isForecast: false },
    { time: '2026-12-10T00:00:00.000Z', pm25: 42, isForecast: false },
    { time: '2026-12-10T06:00:00.000Z', pm25: 38, isForecast: false },
    { time: '2026-12-10T10:00:00.000Z', pm25: 33, isForecast: false },
    { time: '2026-12-10T14:00:00.000Z', pm25: 21.7, isForecast: false },
    { time: '2026-12-10T15:00:00.000Z', pm25: 24.7, isForecast: true },
    { time: '2026-12-10T16:00:00.000Z', pm25: 25.2, isForecast: true },
    { time: '2026-12-10T17:00:00.000Z', pm25: 25.3, isForecast: true },
  ]
  const nowIdx = 5 // 14:00
  const toX = computeTimeAlignedX(pts, 28, 900)
  const ticks = buildHourlyCurveTicks({
    points: pts,
    nowIdx,
    toX,
    width: 900,
    padX: 28,
    minGapPx: 74,
  })

  const nowTick = ticks.find((t) => t.isNow)
  assert.ok(nowTick)
  assert.equal(nowTick.label, 'ตอนนี้ (14:00)')
  assert.equal(nowTick.x, toX(nowIdx))

  for (let i = 1; i < ticks.length; i++) {
    assert.ok(ticks[i].index > ticks[i - 1].index)
    assert.ok(ticks[i].x - ticks[i - 1].x >= 68)
  }
})
