import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Keep the two dev servers from invalidating each other's prebundled dependencies.
  cacheDir: 'node_modules/.vite',
  css: { postcss: { plugins: [] } },
  server: { host: '127.0.0.1', port: 8788, strictPort: true },
  preview: { host: '127.0.0.1', port: 8788, strictPort: true },
  plugins: [cloudflare({ persistState: { path: '../.cloudflare/state' } }), react()],
})
