import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const proxyPath = env.VITE_GISTDA_PROXY_PATH || '/api/gistda'
  const apiBaseUrl =
    env.VITE_GISTDA_API_BASE_URL || 'https://pm25.gistda.or.th/rest'
  const allowedHosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)

  return {
    plugins: [react()],
    server: {
      allowedHosts,
      proxy: {
        [proxyPath]: {
          target: apiBaseUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(new RegExp(`^${proxyPath}`), ''),
        },
      },
    },
    preview: {
      allowedHosts,
    },
  }
})
