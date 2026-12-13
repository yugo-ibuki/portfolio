import { bindings, defineConfig } from 'cf/config'
import { analyticsDatabase } from './analytics/database.js'

export default defineConfig({
  worker: {
    name: 'yugo-ibuki-portfolio',
    compatibilityDate: '2026-07-11',
    compatibilityFlags: ['nodejs_compat', 'global_fetch_strictly_public'],
    entrypoint: '@tanstack/react-start/server-entry',
    observability: {
      enabled: true,
    },
    env: {
      GITHUB_API_KEY: bindings.secret(),
      GITHUB_USER_NAME: bindings.secret(),
      GITHUB_CONTRIBUTIONS_KV: bindings.kv({
        id: '726988350fa8413ab13de6805bce74f8',
      }),
      ANALYTICS_DB: bindings.d1(analyticsDatabase),
      ASSETS: bindings.assets(),
    },
  },
})
