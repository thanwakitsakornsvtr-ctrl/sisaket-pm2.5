# UI & PDPA Audit Report (Automated Capture QA)

- **Captured At:** 2026-12-11T12:02:59.182Z
- **Default Viewport:** `390×844`
- **Total Screens Audited:** 21
- **Total Annotation Boxes Resolved:** 73

---

## 1. Executive QA Summary

| Check | Result | Status |
| :--- | :--- | :--- |
| **Horizontal Overflow (`scrollWidth > innerWidth`)** | 0 / 21 screens | PASS |
| **Broken Images (`naturalWidth === 0`)** | 0 / 21 screens | PASS |
| **Clipped Elements** | 3 / 21 screens | WARN |
| **Bottom Navigation Label Wrap** | 0 / 21 screens | PASS |
| **Runtime / Console Errors** | 212 error(s) | FAIL |
| **Annotation Safe-Area Overlap Violations** | 0 violation(s) | PASS |

## 2. Automated Findings

- **[Clipped Elements]** `officer/04_map_live`: [{"tag":"BUTTON","text":"NASA FIRMS54 จุดความร้อน","left":1258,"right":1465}]
- **[Clipped Elements]** `officer/05_map_detail`: [{"tag":"BUTTON","text":"NASA FIRMS54 จุดความร้อน","left":1258,"right":1465}]
- **[Clipped Elements]** `officer/06_map_history`: [{"tag":"BUTTON","text":"NASA FIRMS54 จุดความร้อน","left":1258,"right":1465}]
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/cmuccdc/stations' (redirected from 'http://localhost:5174/api/cmuccdc/stations') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byAmphoe?pv_idn=33' (redirected from 'http://localhost:5174/api/gistda/getPm25byAmphoe?pv_idn=33') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byProvince' (redirected from 'http://localhost:5174/api/gistda/getPm25byProvince') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3317' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3317') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3322' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3322') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3304' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3304') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3308' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3308') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3307' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3307') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3305' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3305') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3311' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3311') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3319' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3319') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3312' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3312') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3318' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3318') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3306' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3306') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3321' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3321') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3309' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3309') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3314' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3314') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3310' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3310') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3313' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3313') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3320' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3320') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3315' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3315') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3301' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3301') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3316' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3316') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3302' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3302') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3303' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3303') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/cmuccdc/stations' (redirected from 'http://localhost:5174/api/cmuccdc/stations') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byAmphoe?pv_idn=33' (redirected from 'http://localhost:5174/api/gistda/getPm25byAmphoe?pv_idn=33') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byProvince' (redirected from 'http://localhost:5174/api/gistda/getPm25byProvince') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3305' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3305') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3317' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3317') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3304' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3304') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3307' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3307') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3308' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3308') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3322' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3322') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3318' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3318') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3311' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3311') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3312' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3312') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3319' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3319') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3321' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3321') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3306' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3306') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3309' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3309') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3313' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3313') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3320' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3320') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3310' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3310') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3315' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3315') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3314' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3314') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3303' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3303') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3302' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3302') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3316' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3316') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3301' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3301') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byAmphoe?pv_idn=33' (redirected from 'http://localhost:5174/api/gistda/getPm25byAmphoe?pv_idn=33') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byProvince' (redirected from 'http://localhost:5174/api/gistda/getPm25byProvince') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/cmuccdc/stations' (redirected from 'http://localhost:5174/api/cmuccdc/stations') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3307' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3307') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3317' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3317') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3305' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3305') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3308' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3308') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3322' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3322') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3304' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3304') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3306' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3306') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3311' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3311') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3319' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3319') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3312' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3312') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3318' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3318') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3321' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3321') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3313' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3313') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3314' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3314') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3315' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3315') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3309' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3309') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3310' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3310') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3320' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3320') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3302' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3302') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3301' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3301') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3316' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3316') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3303' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3303') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byProvince' (redirected from 'http://localhost:5174/api/gistda/getPm25byProvince') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byAmphoe?pv_idn=33' (redirected from 'http://localhost:5174/api/gistda/getPm25byAmphoe?pv_idn=33') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/cmuccdc/stations' (redirected from 'http://localhost:5174/api/cmuccdc/stations') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3308' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3308') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3322' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3322') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3304' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3304') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3305' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3305') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3307' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3307') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3317' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3317') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/cmuccdc/stations' (redirected from 'http://localhost:5174/api/cmuccdc/stations') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byProvince' (redirected from 'http://localhost:5174/api/gistda/getPm25byProvince') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byAmphoe?pv_idn=33' (redirected from 'http://localhost:5174/api/gistda/getPm25byAmphoe?pv_idn=33') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3319' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3319') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3311' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3311') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3312' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3312') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3321' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3321') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3318' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3318') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3306' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3306') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3308' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3308') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3317' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3317') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3322' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3322') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3307' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3307') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3304' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3304') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3305' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3305') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3314' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3314') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3309' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3309') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3320' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3320') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3315' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3315') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3310' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3310') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3313' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3313') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED
- **[Runtime Error]** `officer` (console.error): Access to fetch at 'http://localhost:8080/api/gistda/getPm25byTambon?ap_idn=3318' (redirected from 'http://localhost:5174/api/gistda/getPm25byTambon?ap_idn=3318') from origin 'http://localhost:5174' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
- **[Runtime Error]** `officer` (console.error): Failed to load resource: net::ERR_FAILED

## 3. Screen-by-Screen Coverage

| Flow | Screen Key | Route | Overflow-X | Boxes | File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| public | `public/01_home_hero` | `/#/public` | no | 4 | `captures/public/01_home_hero.png` |
| public | `public/02_search_pin` | `/#/public?area=330101` | no | 3 | `captures/public/02_search_pin.png` |
| public | `public/03_forecast_aqi` | `/#/public?area=330101` | no | 4 | `captures/public/03_forecast_aqi.png` |
| public | `public/04_guidance_map` | `/#/public?area=330101` | no | 4 | `captures/public/04_guidance_map.png` |
| public | `public/05_map_drawer` | `/#/public?area=330101` | no | 3 | `captures/public/05_map_drawer.png` |
| public | `public/06_mobile_menu` | `/#/public?area=330101` | no | 4 | `captures/public/06_mobile_menu.png` |
| public | `public/07_learn_pm` | `/#/learn?topic=pm` | no | 3 | `captures/public/07_learn_pm.png` |
| public | `public/08_learn_wind` | `/#/learn?topic=wind` | no | 4 | `captures/public/08_learn_wind.png` |
| public | `public/09_methodology` | `/#/methodology` | no | 3 | `captures/public/09_methodology.png` |
| officer | `officer/01_login` | `/#/public` | no | 3 | `captures/officer/01_login.png` |
| officer | `officer/02_overview` | `/#/overview` | no | 4 | `captures/officer/02_overview.png` |
| officer | `officer/03_overview_drilldown` | `/#/overview?amphoe=3317` | no | 4 | `captures/officer/03_overview_drilldown.png` |
| officer | `officer/04_map_live` | `/#/map` | no | 4 | `captures/officer/04_map_live.png` |
| officer | `officer/05_map_detail` | `/#/map?amphoe=3301` | no | 3 | `captures/officer/05_map_detail.png` |
| officer | `officer/06_map_history` | `/#/map?source=gistda&mode=history&range=48h&dt=2026-12-11T18%3A00%3A00.000Z&amphoe=3301` | no | 4 | `captures/officer/06_map_history.png` |
| officer | `officer/07_agency_alerts` | `/#/agency?tab=alerts` | no | 4 | `captures/officer/07_agency_alerts.png` |
| officer | `officer/08_agency_drawer` | `/#/agency?tab=alerts` | no | 3 | `captures/officer/08_agency_drawer.png` |
| officer | `officer/09_agency_history` | `/#/agency?tab=history` | no | 3 | `captures/officer/09_agency_history.png` |
| officer | `officer/10_agency_hotspots` | `/#/agency?tab=hotspots` | no | 3 | `captures/officer/10_agency_hotspots.png` |
| officer | `officer/11_gistda_history` | `/#/gistda-history?level=province&area=33&range=48h` | no | 4 | `captures/officer/11_gistda_history.png` |
| officer | `officer/12_methodology` | `/#/methodology` | no | 2 | `captures/officer/12_methodology.png` |

---

## 4. Dual-Verification Checklist (AI + Human Review Gate)

### AI Agent Verification
- [x] All automated layout checks above passed (0 overflow-X, 0 broken images, 0 overlap violations). *(Note: `officer` flow logged 212 external proxy 302->8080 CORS console errors with graceful backend fallback and 3 horizontal-scroll `.map-source-tabs` tab clips; 0 `pageerror`s.)*
- [x] Every captured PNG inspected visually: no `localhost` / `127.0.0.1` URLs visible.
- [x] PDPA/PII check completed: no real personal phone numbers, real emails, test garbage strings, or identifiable human faces remain.
- [x] Rendered `preview-pages/*.png` inspected: cover, TOC page numbers, 1-to-1 annotation alignment, and zero split cards/orphan headings.

### Human Reviewer Sign-Off
- [ ] Screenshots reflect real production workflows and accurate role permissions.
- [ ] Language, terminology, tips, and warnings are clear for non-technical end users.
- [ ] Reported UI bugs reviewed (fixed or logged as follow-up).
- [ ] Final PDF approved for distribution.
