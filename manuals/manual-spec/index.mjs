import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASSET_CONFIG,
  BRAND,
  CAPTURE_CONFIG,
  OUT_DIR,
  PLAYWRIGHT_PATH,
  ROOT_DIR,
} from './config.mjs';
import { publicFlow, officerFlow } from './flows.mjs';
import {
  PUBLIC_META,
  PUBLIC_THEME,
  PUBLIC_TOC_TEMPLATE,
  buildPublicBodyHtml,
} from './content-public.mjs';
import {
  OFFICER_META,
  OFFICER_THEME,
  OFFICER_TOC_TEMPLATE,
  buildOfficerBodyHtml,
} from './content-officer.mjs';

const SPEC_DIR = path.dirname(fileURLToPath(import.meta.url));

export default {
  rootDir: ROOT_DIR,
  outDir: OUT_DIR,
  capturesRoot: OUT_DIR,
  manifestPath: path.join(SPEC_DIR, 'annotations-manifest.json'),
  playwrightPath: PLAYWRIGHT_PATH || undefined,
  brand: BRAND,
  assets: ASSET_CONFIG,
  fontFamily: "TH Sarabun New",
  lang: "th",
  capture: {
    ...CAPTURE_CONFIG,
    capturesDir: path.join(OUT_DIR, 'captures'),
    flows: [publicFlow, officerFlow],
  },
  manuals: [
    {
      name: "public",
      layout: "mobile",
      viewport: {"width":390,"height":844},
      meta: PUBLIC_META,
      theme: PUBLIC_THEME,
      tocTemplate: PUBLIC_TOC_TEMPLATE,
      buildBodyFn: buildPublicBodyHtml,
      outputFilename: "คู่มือการใช้งาน_สำหรับประชาชนทั่วไป.pdf",
      lang: "th",
    },
    {
      name: "officer",
      layout: "desktop",
      viewport: {"width":1280,"height":800},
      meta: OFFICER_META,
      theme: OFFICER_THEME,
      tocTemplate: OFFICER_TOC_TEMPLATE,
      buildBodyFn: buildOfficerBodyHtml,
      outputFilename: "คู่มือการใช้งาน_สำหรับเจ้าหน้าที่หน่วยงาน.pdf",
      lang: "th",
    }
  ],
};
