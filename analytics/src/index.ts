import { handleRequest } from './server'
import { handleScheduled } from './jobs/collect'

export default {
  fetch: handleRequest,
  scheduled: handleScheduled,
} satisfies ExportedHandler<Cloudflare.Env>
