import { timingSafeEqual } from 'node:crypto'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/server/validators/cf-worker'
import { z } from 'zod'
import {
  getPortfolio,
  portfolioResultSchema,
  portfolioSchema,
  portfolioSections,
  sectionSchema,
} from './portfolio'

const tokenPattern = /^[a-f0-9]{64}$/
const encoder = new TextEncoder()
const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}
const sectionDescriptions = {
  profile: 'Read the public profile, introduction, location and activity links.',
  skills: 'Read skills by category, with published experience in years and proficiency levels.',
  works: 'Read portfolio projects, source and live links, and available project details.',
  background: 'Read side work and mentoring activities, dates and reference links.',
  experience:
    'Read employment history and job titles, including optional role summaries and highlights. Null end dates mean ongoing; masked names are preserved.',
  education: 'Read education history, institutions, locations and majors.',
  certificates: 'Read qualifications, certificate categories and published scores or levels.',
  publications: 'Read publications, publication dates, contributions and links.',
  presentations: 'Read presentations, descriptions and links.',
  volunteer: 'Read volunteer activities, descriptions and related links.',
  articles: 'Read published articles, descriptions and links.',
} satisfies Record<z.infer<typeof sectionSchema>, string>

function portfolioResponse(section?: z.infer<typeof sectionSchema>): {
  structuredContent: ReturnType<typeof getPortfolio>
  content: { type: 'text'; text: string }[]
} {
  const result = getPortfolio(section)
  return {
    structuredContent: result,
    content: [{ type: 'text', text: JSON.stringify(result) }],
  }
}

function createServer() {
  const server = new McpServer(
    { name: 'yugo-ibuki-portfolio', version: '1.0.0' },
    { jsonSchemaValidator: new CfWorkerJsonSchemaValidator() }
  )
  server.registerTool(
    'get_portfolio',
    {
      description:
        'Read all public portfolio categories by omitting section. Prefer the dedicated get_<section> tools for individual categories; the optional section argument remains supported. Skill terms are years as published; null end dates mean ongoing. Data reflects the Worker deployment.',
      inputSchema: z.object({ section: sectionSchema.optional() }),
      outputSchema: portfolioResultSchema,
      annotations: readOnlyAnnotations,
    },
    ({ section }) => portfolioResponse(section)
  )
  for (const section of portfolioSections) {
    server.registerTool(
      `get_${section}`,
      {
        description: sectionDescriptions[section],
        inputSchema: z.object({}),
        outputSchema: z.object({
          section: z.literal(section),
          data: portfolioSchema.shape[section],
        }),
        annotations: readOnlyAnnotations,
      },
      () => portfolioResponse(section)
    )
  }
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
