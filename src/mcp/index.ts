import { handleMcpRequest } from './server'

export default { fetch: handleMcpRequest } satisfies ExportedHandler<Cloudflare.Env>
