import { beforeAll, describe, expect, test } from 'bun:test'
import { generateKeyPair, SignJWT } from 'jose'
import type { JWTPayload, JWTVerifyGetKey } from 'jose'
import { hasOwnerAccess, isLocalDevelopment } from '../src/access'
import { dashboardRange, loadDashboard } from '../src/dashboard'
import worker from '../src/index'
import { createRequestHandler } from '../src/server'
import type { Daily } from '../src/types'

const config = {
  ACCESS_TEAM_DOMAIN: 'owner.cloudflareaccess.com',
  ACCESS_AUD: 'analytics-audience',
  ACCESS_EMAIL: 'owner@example.com',
}
let keys: Awaited<ReturnType<typeof generateKeyPair>>
const getKey: JWTVerifyGetKey = async () => keys.publicKey
beforeAll(async () => {
  keys = await generateKeyPair('RS256')
})

const token = async (claims: JWTPayload = {}) =>
  new SignJWT({
    iss: 'https://owner.cloudflareaccess.com',
    aud: config.ACCESS_AUD,
    email: config.ACCESS_EMAIL,
    exp: Math.floor(Date.now() / 1000) + 600,
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256' })
    .sign(keys.privateKey)

const request = (path: string, jwt?: string, method = 'GET') =>
  new Request(`https://analytics.example.com${path}`, {
    method,
    headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {},
  })

const daily = (date: string): Daily => ({
  date,
  collectedAt: '2026-12-12T16:00:00.000Z',
  visits: 1,
  pageViews: 2,
  referrers: [],
  entries: [],
  pages: [],
  countries: [],
  devices: [],
  browsers: [],
  os: [],
  lcpMs: null,
  sampled: false,
})

const environment = (days: Daily[] = []) => {
  const reads: string[][] = []
  const env = {
    ...config,
    ANALYTICS_LOCAL_D1: 'false',
    DB: {
      batch: async () => [{ results: [] }, { results: [] }],
      prepare: () => ({
        bind: (start: string, end: string) => ({
          all: async () => {
            reads.push([start, end])
            return {
              results: days
                .filter((day) => day.date >= start && day.date <= end)
                .map((day) => ({ data: JSON.stringify(day) })),
            }
          },
        }),
      }),
    },
    ASSETS: { fetch: async () => new Response('<html>private dashboard</html>') },
  } as unknown as Cloudflare.Env
  return { env, reads }
}

describe('owner Access verification', () => {
  test('accepts a signed JWT with all required claims', async () => {
    expect(await hasOwnerAccess(request('/', await token()), config, getKey)).toBe(true)
  })

  test('rejects missing, incorrect, expired, or not-yet-active claims', async () => {
    for (const claims of [
      { exp: undefined },
      { email: undefined },
      { email: 'other@example.com' },
      { aud: 'other-audience' },
      { iss: 'https://other.cloudflareaccess.com' },
      { exp: Math.floor(Date.now() / 1000) - 1 },
      { nbf: Math.floor(Date.now() / 1000) + 600 },
    ]) {
      expect(await hasOwnerAccess(request('/', await token(claims)), config, getKey)).toBe(false)
    }
  })

  test('rejects forged signatures, alternate algorithms, and plain identity headers', async () => {
    const parts = (await token()).split('.')
    parts[2] = `${parts[2][0] === 'a' ? 'b' : 'a'}${parts[2].slice(1)}`
    expect(await hasOwnerAccess(request('/', parts.join('.')), config, getKey)).toBe(false)
    const symmetricToken = await new SignJWT({ email: config.ACCESS_EMAIL })
      .setProtectedHeader({ alg: 'HS256' })
      .sign(new Uint8Array(32))
    expect(await hasOwnerAccess(request('/', symmetricToken), config, getKey)).toBe(false)
    expect(
      await hasOwnerAccess(
        new Request('https://analytics.example.com/', {
          headers: { 'Cf-Access-Authenticated-User-Email': config.ACCESS_EMAIL },
        }),
        config,
        getKey
      )
    ).toBe(false)
  })

  test('fails closed for absent or invalid configuration', async () => {
    const jwt = await token()
    for (const invalid of [
      {},
      { ...config, ACCESS_AUD: '' },
      { ...config, ACCESS_EMAIL: '' },
      { ...config, ACCESS_TEAM_DOMAIN: 'https://owner.cloudflareaccess.com' },
      { ...config, ACCESS_TEAM_DOMAIN: 'owner.cloudflareaccess.com.attacker.com' },
      { ...config, ACCESS_TEAM_DOMAIN: 'localhost' },
      { ...config, ACCESS_TEAM_DOMAIN: 'owner.cloudflareaccess.com/path' },
    ]) {
      expect(await hasOwnerAccess(request('/', jwt), invalid, getKey)).toBe(false)
    }
  })

  test('only permits loopback when the build is explicitly development', () => {
    for (const hostname of ['localhost', '127.0.0.1']) {
      const local = new Request(`http://${hostname}:3000/`)
      expect(isLocalDevelopment(local, true)).toBe(true)
      expect(isLocalDevelopment(local, false)).toBe(false)
    }
    expect(isLocalDevelopment(new Request('https://analytics.example.com/'), true)).toBe(false)
    expect(isLocalDevelopment(new Request('http://localhost.attacker.com/'), true)).toBe(false)
  })
})

describe('completed-day dashboard ranges', () => {
  const now = new Date('2026-12-12T16:00:00.000Z')
  const url = (query = '') => new URL(`https://analytics.example.com/api/dashboard${query}`)

  test('defaults to seven complete days and an adjacent previous period', () => {
    expect(dashboardRange(url(), now)).toEqual({
      start: '2026-12-06',
      end: '2026-12-12',
      today: '2026-12-13',
      previousStart: '2026-11-29',
      previousEnd: '2026-12-05',
    })
  })

  test('supports 28 and 90 day ranges and an explicit completed end date', () => {
    expect(dashboardRange(url('?days=28'), now)).toMatchObject({
      start: '2026-11-15',
      previousStart: '2026-10-18',
      previousEnd: '2026-11-14',
    })
    expect(dashboardRange(url('?days=90'), now)).toMatchObject({
      start: '2026-09-14',
      previousStart: '2026-06-16',
      previousEnd: '2026-09-13',
    })
    expect(dashboardRange(url('?days=7&end=2026-12-01'), now)).toMatchObject({
      start: '2026-11-25',
      end: '2026-12-01',
    })
  })

  test('rejects unsupported ranges and impossible, incomplete, or malformed dates', () => {
    for (const query of [
      '?days=1',
      '?days=07',
      '?days=',
      '?end=2026-02-29',
      '?end=2026-12-13',
      '?end=2027-01-01',
      '?end=bad',
      '?end=',
      '?end=0000-01-01',
    ]) {
      expect(() => dashboardRange(url(query), now)).toThrow(RangeError)
    }
  })

  test('reads both periods once and preserves missing rows in production', async () => {
    const { env, reads } = environment([
      daily('2026-11-29'),
      daily('2026-12-05'),
      daily('2026-12-08'),
      daily('2026-12-12'),
    ])
    const result = await loadDashboard(url(), env, false, now)
    expect(reads).toEqual([['2026-11-29', '2026-12-12']])
    expect(result.isDemo).toBe(false)
    expect(result.previous.map((day) => day.date)).toEqual(['2026-11-29', '2026-12-05'])
    expect(result.days.map((day) => day.date)).toEqual(['2026-12-08', '2026-12-12'])
  })

  test('production with no rows stays empty instead of returning demo data', async () => {
    const { env } = environment()
    const result = await loadDashboard(url(), env, false, now)
    expect(result.isDemo).toBe(false)
    expect(result.days).toEqual([])
    expect(result.previous).toEqual([])
    expect(result.engagement).toEqual([])
    expect(result.githubProjects).toEqual([])
  })

  test('local D1 requires the explicit local binding', async () => {
    const { env, reads } = environment()
    env.ANALYTICS_LOCAL_D1 = 'true'
    expect((await loadDashboard(url(), env, true, now)).isDemo).toBe(false)
    expect(reads).toHaveLength(1)
  })

  test('local mode without credentials uses marked demo data without reading D1', async () => {
    const { env, reads } = environment()
    const result = await loadDashboard(url(), env, true, now)
    expect(result.isDemo).toBe(true)
    expect(result.days).toHaveLength(7)
    expect(result.previous).toHaveLength(7)
    expect(result.engagement.length).toBeGreaterThan(0)
    expect(result.githubProjects.length).toBeGreaterThan(0)
    expect(reads).toHaveLength(0)
  })
})

describe('Worker HTTP access and API responses', () => {
  const authorizedHandler = createRequestHandler((req, env) => hasOwnerAccess(req, env, getKey))

  test('blocks unauthenticated HTML, assets, API, and production loopback requests', async () => {
    const { env } = environment()
    for (const path of ['/', '/assets/app.js', '/api/dashboard', '/api/other']) {
      expect((await worker.fetch(request(path), env)).status).toBe(403)
    }
    expect((await worker.fetch(new Request('http://localhost:3000/'), env)).status).toBe(403)
    expect((await worker.fetch(request('/', 'not-a-jwt'), env)).status).toBe(403)
  })

  test('serves owner HTML and API, returns HEAD without a body, rejects mutation', async () => {
    const { env } = environment()
    const jwt = await token()
    expect(await (await authorizedHandler(request('/', jwt), env)).text()).toContain('private')
    const data = await authorizedHandler(request('/api/dashboard?end=2026-12-01', jwt), env)
    expect(data.status).toBe(200)
    expect(data.headers.get('Cache-Control')).toBe('no-store')
    expect(await data.json()).toMatchObject({ isDemo: false, days: [], previous: [] })
    const head = await authorizedHandler(request('/api/dashboard', jwt, 'HEAD'), env)
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
    const mutation = await authorizedHandler(request('/api/dashboard', jwt, 'POST'), env)
    expect(mutation.status).toBe(405)
    expect(mutation.headers.get('Allow')).toBe('GET, HEAD')
  })

  test('returns generic errors for invalid queries, unknown APIs and failed data reads', async () => {
    const { env } = environment()
    const jwt = await token()
    expect((await authorizedHandler(request('/api/dashboard?days=99', jwt), env)).status).toBe(400)
    expect((await authorizedHandler(request('/api/unknown', jwt), env)).status).toBe(404)
    env.DB = {
      prepare: () => {
        throw new Error('secret database details')
      },
    } as unknown as D1Database
    const failed = await authorizedHandler(request('/api/dashboard', jwt), env)
    expect(failed.status).toBe(503)
    expect(await failed.json()).toEqual({ error: 'Dashboard unavailable' })
  })

  test('scheduled collection rejects absent credentials before reading D1', async () => {
    const { env, reads } = environment()
    await expect(
      worker.scheduled({ scheduledTime: Date.now() } as ScheduledController, env)
    ).rejects.toThrow('Collection is not configured')
    expect(reads).toHaveLength(0)
  })
})
