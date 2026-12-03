import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_ENV_DIR = path.resolve(__dirname, '..')

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ROOT_ENV_DIR, '')

  const backendTarget =
    env.VITE_BACKEND_PROXY_TARGET || 'http://127.0.0.1:4000'

  const gistdaProxyPath = env.VITE_GISTDA_PROXY_PATH || '/api/gistda'
  const gistdaBaseUrl =
    env.VITE_GISTDA_API_BASE_URL || 'https://pm25.gistda.or.th/rest'

  const cmuccdcProxyPath = env.VITE_CMUCCDC_PROXY_PATH || '/api/cmuccdc'
  const cmuccdcBaseUrl =
    env.VITE_CMUCCDC_API_BASE_URL || 'https://www.cmuccdc.org/api/ccdc'

  const allowedHosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)

  return {
    envDir: ROOT_ENV_DIR,
    plugins: [react()],
    server: {
      allowedHosts,
      proxy: {
        '/api/auth': { target: backendTarget, changeOrigin: true },
        '/api/public': { target: backendTarget, changeOrigin: true },
        '/api/agency': { target: backendTarget, changeOrigin: true },
        '/api/admin': { target: backendTarget, changeOrigin: true },
        '/api/health': { target: backendTarget, changeOrigin: true },
        [gistdaProxyPath]: {
          target: gistdaBaseUrl,
          changeOrigin: true,
          rewrite: (p) => p.replace(new RegExp(`^${gistdaProxyPath}`), ''),
        },
        [cmuccdcProxyPath]: {
          target: cmuccdcBaseUrl,
          changeOrigin: true,
          rewrite: (p) => p.replace(new RegExp(`^${cmuccdcProxyPath}`), ''),
        },
      },
    },
    preview: {
      allowedHosts,
    },
  }
})
