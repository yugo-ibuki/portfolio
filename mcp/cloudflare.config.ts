import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'yugo-ibuki-portfolio-mcp',
    domains: ['mcp.y-ibuki91.app'],
    entrypoint: '../src/mcp/index.ts',
    compatibilityDate: '2026-12-05',
    compatibilityFlags: ['nodejs_compat'],
    env: { MCP_AUTH_TOKEN: bindings.secret() },
    observability: { enabled: true, headSamplingRate: 1 },
  },
})
