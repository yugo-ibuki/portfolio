import assert from 'node:assert/strict'

const pending: Promise<void>[] = []
function describe(_name: string, body: () => void) {
  body()
}
function test(name: string, body: () => void | Promise<void>) {
  pending.push(
    Promise.resolve()
      .then(body)
      .catch((error: unknown) => {
        throw new Error(name, { cause: error })
      })
  )
}
function expect(actual: unknown) {
  return {
    toBe: (expected: unknown) => assert.equal(actual, expected),
    toEqual: (expected: unknown) => assert.deepEqual(actual, expected),
    toBeNull: () => assert.equal(actual, null),
    toHaveLength: (length: number) => {
      assert.ok(Array.isArray(actual))
      assert.equal(actual.length, length)
    },
    not: { toBe: (expected: unknown) => assert.notEqual(actual, expected) },
  }
}
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/server/validators/cf-worker'
import { z } from 'zod'
import { handleMcpRequest } from './server'
import {
  getPortfolio,
  portfolio,
  portfolioResultSchema,
  portfolioSchema,
  portfolioSections,
} from './portfolio'
import { skills } from '../content/skills'
import { works } from '../content/works'
import { experiences } from '../content/experience'
import { sideWorks } from '../content/background'

// Public fixed test credential; never used by the deployed Worker.
const token = 'a'.repeat(64)
const env = { MCP_AUTH_TOKEN: token }
const endpoint = 'https://portfolio-mcp.example/mcp'
const toolNames = ['get_portfolio', ...portfolioSections.map((section) => `get_${section}`)]
const readOnlyAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

function expectPortfolioResult(
  result: { isError?: boolean; structuredContent?: unknown; content: unknown },
  expected: ReturnType<typeof getPortfolio>
) {
  expect(result.isError).not.toBe(true)
  expect(result.structuredContent).toEqual(expected)
  const content = z
    .array(z.object({ type: z.literal('text'), text: z.string() }))
    .parse(result.content)
  expect(content).toHaveLength(1)
  for (const item of content) {
    expect(JSON.parse(item.text)).toEqual(expected)
  }
}

function request(headers: HeadersInit = {}, url = endpoint) {
  return new Request(url, { method: 'POST', headers, body: '{}' })
}

async function connectClient() {
  const client = new Client(
    { name: 'portfolio-test', version: '1.0.0' },
    {
      jsonSchemaValidator: new CfWorkerJsonSchemaValidator(),
      versionNegotiation: { mode: 'auto' },
    }
  )
  const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: async (input, init) => handleMcpRequest(new Request(input, init), env),
  })
  await client.connect(transport)
  assert.equal(client.getProtocolEra(), 'modern')
  return client
}

describe('MCP authentication boundary', () => {
  test('rejects missing, malformed, wrong and query-only credentials', async () => {
    for (const authorization of [
      '',
      'Bearer ',
      'Basic abc',
      `Bearer ${'b'.repeat(64)}`,
      `Bearer ${'A'.repeat(64)}`,
      `Bearer ${'a'.repeat(63)}`,
    ]) {
      expect((await handleMcpRequest(request({ Authorization: authorization }), env)).status).toBe(
        401
      )
    }
    expect((await handleMcpRequest(request({}, `${endpoint}?token=${token}`), env)).status).toBe(
      401
    )
  })
  test('fails closed when the server token is absent or malformed', async () => {
    for (const configured of ['', 'short', 'A'.repeat(64)]) {
      expect(
        (
          await handleMcpRequest(request({ Authorization: `Bearer ${token}` }), {
            MCP_AUTH_TOKEN: configured,
          })
        ).status
      ).toBe(503)
    }
    // Reflect deletion to exercise a missing runtime binding without lying about its type.
    const missing = { ...env }
    Reflect.deleteProperty(missing, 'MCP_AUTH_TOKEN')
    expect((await handleMcpRequest(request(), missing)).status).toBe(503)
  })
  test('rejects a foreign Origin and routes only /mcp', async () => {
    expect(
      (
        await handleMcpRequest(
          request({ Authorization: `Bearer ${token}`, Origin: 'https://untrusted.example' }),
          env
        )
      ).status
    ).toBe(403)
    expect(
      (await handleMcpRequest(request({}, 'https://portfolio-mcp.example/'), env)).status
    ).toBe(404)
  })
})

describe('public portfolio data', () => {
  test('preserves the existing data, unknown dates and masked company name', () => {
    expect(portfolio.skills).toEqual(skills)
    expect(portfolio.experience).toEqual(experiences)
    expect(portfolio.background).toHaveLength(sideWorks.length)
    expect(portfolio.works.map((work) => work.name)).toEqual(works.map((work) => work.name))
    expect(portfolio.experience.at(-1)?.endDate).toBeNull()
    expect(portfolio.experience.at(-1)?.title).toBe('■ ■ ■ ■ ■ (New)')
    expect(portfolio.profile.photo).toBe('https://y-ibuki91.app/assets/me.jpeg')
    expect(portfolio.works.find((work) => work.name === 'swinwin')?.pageUrl).toBe(
      'https://y-ibuki91.app/works/swinwin'
    )
    for (const section of portfolioSections) {
      expect(portfolioResultSchema.safeParse(getPortfolio(section)).success).toBe(true)
    }
  })
})

describe('MCP SDK integration', () => {
  test('discovers all read-only tools and retrieves all data and dedicated categories', async () => {
    const client = await connectClient()
    try {
      const list = await client.listTools()
      expect(list.tools.map((tool) => tool.name)).toEqual(toolNames)
      for (const tool of list.tools) {
        expect(tool.annotations).toEqual(readOnlyAnnotations)
      }
      const all = await client.callTool({ name: 'get_portfolio', arguments: {} })
      expectPortfolioResult(all, getPortfolio())
      for (const section of portfolioSections) {
        const tool = list.tools.find((entry) => entry.name === `get_${section}`)
        assert.ok(tool)
        expect(tool.inputSchema.properties).toEqual({})
        expect(tool.inputSchema.required ?? []).toEqual([])
        assert.ok(tool.outputSchema)
        const expectedOutput = z.toJSONSchema(
          z.object({ section: z.literal(section), data: portfolioSchema.shape[section] })
        )
        // Compare the advertised JSON without Zod's non-JSON standard-schema metadata.
        expect(tool.outputSchema).toEqual(JSON.parse(JSON.stringify(expectedOutput)))
        const result = await client.callTool({ name: `get_${section}`, arguments: {} })
        expectPortfolioResult(result, getPortfolio(section))
        const legacyArgument = await client.callTool({
          name: 'get_portfolio',
          arguments: { section },
        })
        expectPortfolioResult(legacyArgument, getPortfolio(section))
      }
      const invalid = await client.callTool({
        name: 'get_portfolio',
        arguments: { section: 'private' },
      })
      expect(invalid.isError).toBe(true)
    } finally {
      await client.close()
    }
  })
  test('serves independent concurrent clients without a session', async () => {
    const clients = await Promise.all([connectClient(), connectClient()])
    try {
      const results = await Promise.all(
        clients.map((client) => client.callTool({ name: 'get_profile', arguments: {} }))
      )
      expect(results[0].structuredContent).toEqual(results[1].structuredContent)
    } finally {
      await Promise.all(clients.map((client) => client.close()))
    }
  })
  test('supports legacy initialize and subsequent independent tools requests', async () => {
    async function rpc(body: object) {
      const response = await handleMcpRequest(
        new Request(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
            Origin: 'https://portfolio-mcp.example',
          },
          body: JSON.stringify(body),
        }),
        env
      )
      expect(response.status).toBe(200)
      expect(response.headers.get('mcp-session-id')).toBeNull()
      const data = await response.text()
      return JSON.parse(
        data
          .split('\n')
          .find((line) => line.startsWith('data: '))
          ?.slice(6) ?? data
      )
    }
    const initialized = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'legacy-test', version: '1.0.0' },
      },
    })
    expect(initialized.result.serverInfo.name).toBe('yugo-ibuki-portfolio')
    const listed = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    expect(listed.result.tools.map((tool: { name: string }) => tool.name)).toEqual(toolNames)
    const called = await rpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'get_portfolio', arguments: { section: 'skills' } },
    })
    expectPortfolioResult(called.result, getPortfolio('skills'))
    const all = await rpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_portfolio', arguments: {} },
    })
    expectPortfolioResult(all.result, getPortfolio())
    for (const [index, section] of portfolioSections.entries()) {
      const dedicated = await rpc({
        jsonrpc: '2.0',
        id: index + 5,
        method: 'tools/call',
        params: { name: `get_${section}`, arguments: {} },
      })
      expectPortfolioResult(dedicated.result, getPortfolio(section))
    }
  })
})

await Promise.all(pending)
console.log(
  'MCP authentication, public data, current/legacy SDK integration and concurrency checks passed'
)
