import { hasOwnerAccess, isLocalDevelopment } from './access'
import { loadDashboard } from './dashboard'

const json = (data: unknown, status = 200, headers: HeadersInit = {}): Response =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  })

export const createRequestHandler =
  (authorize = hasOwnerAccess) =>
  async (request: Request, env: Cloudflare.Env): Promise<Response> => {
    const isLocal = isLocalDevelopment(request)
    const respond = (response: Response) =>
      request.method === 'HEAD' ? new Response(null, response) : response
    if (!isLocal && !(await authorize(request, env))) {
      return respond(json({ error: 'Access denied' }, 403))
    }
    if (!['GET', 'HEAD'].includes(request.method)) {
      return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, HEAD' })
    }

    const url = new URL(request.url)
    if (url.pathname === '/api/dashboard') {
      try {
        return respond(json(await loadDashboard(url, env, isLocal)))
      } catch (error) {
        return respond(
          error instanceof RangeError
            ? json({ error: 'Invalid date range' }, 400)
            : json({ error: 'Dashboard unavailable' }, 503)
        )
      }
    }
    if (url.pathname.startsWith('/api/')) return respond(json({ error: 'Not found' }, 404))
    try {
      return respond(await env.ASSETS.fetch(request))
    } catch {
      return respond(json({ error: 'Page unavailable' }, 503))
    }
  }

export const handleRequest = createRequestHandler()
