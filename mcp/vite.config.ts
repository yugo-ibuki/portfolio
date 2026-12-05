import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  server: { port: 8787, strictPort: true },
  preview: { port: 8787, strictPort: true },
  resolve: { tsconfigPaths: true },
  plugins: [cloudflare()],
})
