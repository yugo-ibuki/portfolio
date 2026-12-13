import { cloudflare } from '@cloudflare/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  css: { postcss: { plugins: [] } },
  server: { host: '127.0.0.1', port: 8788, strictPort: true },
  preview: { host: '127.0.0.1', port: 8788, strictPort: true },
  plugins: [cloudflare(), react()],
})
