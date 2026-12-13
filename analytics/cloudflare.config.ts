import { bindings, defineConfig, triggers } from 'cf/config'
import { analyticsDatabase } from './database.js'

export default defineConfig({
  worker: {
    name: 'yugo-ibuki-portfolio-analytics',
    domains: ['analytics.y-ibuki91.app'],
    workersDev: false,
    previewUrls: false,
    compatibilityDate: '2026-12-05',
    entrypoint: './src/index.ts',
    assets: { runWorkerFirst: true },
    // 16:00 UTC = 翌日 01:00 JST
    triggers: [triggers.scheduled({ schedule: '0 16 * * *' })],
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1(analyticsDatabase),
      ANALYTICS_ACCOUNT_ID: bindings.secret(),
      ANALYTICS_SITE_TAG: bindings.secret(),
      ANALYTICS_API_TOKEN: bindings.secret(),
      ACCESS_TEAM_DOMAIN: bindings.secret(),
      ACCESS_AUD: bindings.secret(),
      ACCESS_EMAIL: bindings.secret(),
      ANALYTICS_LOCAL_D1: bindings.text(process.env.ANALYTICS_LOCAL_D1 ?? 'false'),
    },
  },
})
