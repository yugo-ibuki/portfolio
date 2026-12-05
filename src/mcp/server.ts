import { timingSafeEqual } from 'node:crypto'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/server/validators/cf-worker'
import { z } from 'zod'
import { getPortfolio, portfolioResultSchema, sectionSchema } from './portfolio'

const tokenPattern = /^[a-f0-9]{64}$/
const encoder = new TextEncoder()

function createServer() {
  const server = new McpServer(
    { name: 'yugo-ibuki-portfolio', version: '1.0.0' },
    { jsonSchemaValidator: new CfWorkerJsonSchemaValidator() }
  )
  server.registerTool(
    'get_portfolio',
    {
      description:
        'Read the public portfolio. Omit section to retrieve all categories. Skill terms are years as published; null end dates mean ongoing. Data reflects the Worker deployment.',
      inputSchema: z.object({ section: sectionSchema.optional() }),
      outputSchema: portfolioResultSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ section }) => {
      const result = getPortfolio(section)
      return {
        structuredContent: result,
        content: [{ type: 'text', text: JSON.stringify(result) }],
      }
    }
  )
  return server
}

export async function handleMcpRequest(request: Request, env: Cloudflare.Env): Promise<Response> {
  if (new URL(request.url).pathname !== '/mcp') return new Response('Not found', { status: 404 })
  const expected = env.MCP_AUTH_TOKEN
  if (typeof expected !== 'string' || !tokenPattern.test(expected)) {
    return new Response('MCP authentication is not configured', { status: 503 })
  }
  const authorization = request.headers.get('Authorization')
  const supplied = authorization?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1]
  if (
    !supplied ||
    !tokenPattern.test(supplied) ||
    !timingSafeEqual(encoder.encode(supplied), encoder.encode(expected))
  ) {
    return new Response('Unauthorized', { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } })
  }
  const origin = request.headers.get('Origin')
  if (origin !== null && origin !== new URL(request.url).origin) {
    return new Response('Forbidden origin', { status: 403 })
  }
  // The SDK creates and closes a fresh server for every modern or legacy request.
  const handler = createMcpHandler(createServer)
  return handler.fetch(request)
}
