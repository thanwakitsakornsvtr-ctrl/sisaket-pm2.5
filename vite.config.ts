import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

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
          rewrite: (path) => path.replace(new RegExp(`^${gistdaProxyPath}`), ''),
        },
        [cmuccdcProxyPath]: {
          target: cmuccdcBaseUrl,
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(new RegExp(`^${cmuccdcProxyPath}`), ''),
        },
      },
    },
    preview: {
      allowedHosts,
    },
  }
})
