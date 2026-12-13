import { describe, expect, test } from 'bun:test'
import { CloudflareAnalyticsError, fetchDay } from './cloudflare'

type FetchRequest = NonNullable<Parameters<typeof fetchDay>[2]>

const config = { accountId: 'account-secret', siteTag: 'site-secret', token: 'token-secret' }
const row = (count = 1, visits = 1, dimensions = {}, sampleInterval = 1) => ({
  count,
  sum: { visits },
  avg: { sampleInterval },
  dimensions: {
    refererHost: '',
    requestPath: '/',
    countryName: 'Japan',
    deviceType: 'desktop',
    userAgentBrowser: 'Chrome',
    userAgentOS: 'macOS',
    ...dimensions,
  },
})
const payload = (pageloads: unknown[] = [], vitals: unknown[] = []) => ({
  data: { viewer: { accounts: [{ accountTag: config.accountId, pageloads, vitals }] } },
})
const respond = (body: unknown, status = 200): FetchRequest =>
  (async () => Response.json(body, { status })) as FetchRequest
const run = (body: unknown) => fetchDay('2026-12-12', config, respond(body))

describe('Cloudflare daily analytics', () => {
  test('queries the exact account/site/root host and JST half-open day without bots', async () => {
    let url: unknown
    let init: RequestInit | undefined
    const request = (async (input: unknown, options?: RequestInit) => {
      url = input
      init = options
      return Response.json(payload())
    }) as FetchRequest
    await fetchDay('2026-12-12', config, request)
    expect(url).toBe('https://api.cloudflare.com/client/v4/graphql')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({
      Authorization: 'Bearer token-secret',
      'Content-Type': 'application/json',
    })
    const body = JSON.parse(init?.body as string)
    expect(body.variables).toEqual({
      accountTag: config.accountId,
      siteTag: config.siteTag,
      start: '2026-12-11T15:00:00.000Z',
      end: '2026-12-12T15:00:00.000Z',
    })
    expect(body.query).toContain('$accountTag: string!, $siteTag: string!')
    expect(body.query).toContain('accounts(filter: { accountTag: $accountTag })')
    expect(body.query.match(/siteTag: \$siteTag/g)).toHaveLength(2)
    expect(body.query.match(/requestHost: "y-ibuki91.app"/g)).toHaveLength(2)
    expect(body.query.match(/bot: 0/g)).toHaveLength(2)
    expect(body.query.match(/datetime_geq: \$start/g)).toHaveLength(2)
    expect(body.query.match(/datetime_lt: \$end/g)).toHaveLength(2)
    expect(body.query).toContain('limit: 10000')
    expect(body.query).toContain('largestContentfulPaintP75')
    expect(body.query).not.toMatch(/clientIP|refererPath|datetimeMinute/)
  })

  test('returns explicit zeros only for a valid empty account dataset', async () => {
    const result = await run(payload())
    expect(result).toMatchObject({
      date: '2026-12-12',
      visits: 0,
      pageViews: 0,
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
    expect(Number.isNaN(Date.parse(result.collectedAt))).toBe(false)
  })

  test('reduces visits separately from internal page views and strips query parameters', async () => {
    const result = await run(
      payload([
        row(2, 2, { requestPath: '/?email=secret', refererHost: 'google.com' }),
        row(3, 0, { requestPath: '/works?token=secret#part', refererHost: 'y-ibuki91.app' }),
        row(1, 1, {
          requestPath: '/#top',
          deviceType: 'mobile',
          userAgentBrowser: 'Safari',
          userAgentOS: 'iOS',
        }),
      ])
    )
    expect(result.visits).toBe(3)
    expect(result.pageViews).toBe(6)
    expect(result.referrers).toEqual([
      { label: 'google.com', value: 2 },
      { label: '', value: 1 },
    ])
    expect(result.entries).toEqual([{ label: '/', value: 3 }])
    expect(result.pages).toEqual(
      [
        { label: '/works', value: 3 },
        { label: '/', value: 3 },
      ].sort((a, b) => a.label.localeCompare(b.label))
    )
    expect(result.countries).toEqual([{ label: 'Japan', value: 3 }])
    expect(result.devices).toEqual([
      { label: 'desktop', value: 2 },
      { label: 'mobile', value: 1 },
    ])
    expect(result.browsers).toEqual([
      { label: 'Chrome', value: 2 },
      { label: 'Safari', value: 1 },
    ])
    expect(result.os).toEqual([
      { label: 'macOS', value: 2 },
      { label: 'iOS', value: 1 },
    ])
    expect(JSON.stringify(result)).not.toContain('secret')
    expect(result).not.toHaveProperty('dimensions')
  })

  test('marks adaptive sampling and converts the daily LCP p75 from microseconds', async () => {
    const result = await run(
      payload(
        [row(4, 2, {}, 2)],
        [
          {
            avg: { sampleInterval: 1 },
            quantiles: { largestContentfulPaintP75: 2_500_000 },
          },
        ]
      )
    )
    expect(result.sampled).toBe(true)
    expect(result.lcpMs).toBe(2500)
    const sampledVitals = await run(
      payload(
        [row()],
        [
          {
            avg: { sampleInterval: 4 },
            quantiles: { largestContentfulPaintP75: -1 },
          },
        ]
      )
    )
    expect(sampledVitals.sampled).toBe(true)
    expect(sampledVitals.lcpMs).toBeNull()
  })

  test('rejects results reaching the group limit', async () => {
    await expect(run(payload(Array.from({ length: 10_000 }, () => row())))).rejects.toMatchObject({
      reason: 'truncated',
    })
  })

  test('rejects missing credentials before issuing any request', async () => {
    let hasCalled = false
    const request = (async () => {
      hasCalled = true
      return Response.json(payload())
    }) as FetchRequest
    await expect(fetchDay('2026-12-12', { ...config, token: ' ' }, request)).rejects.toMatchObject({
      reason: 'configuration',
    })
    await expect(
      fetchDay('2026-12-12', { ...config, token: undefined } as unknown as typeof config, request)
    ).rejects.toMatchObject({ reason: 'configuration' })
    expect(hasCalled).toBe(false)
  })

  test('rejects HTTP and network failures without leaking upstream errors', async () => {
    await expect(
      fetchDay('2026-12-12', config, respond({ error: config.token }, 403))
    ).rejects.toMatchObject({ reason: 'http', status: 403 })
    const request = (async () => {
      throw new Error(config.token)
    }) as FetchRequest
    try {
      await fetchDay('2026-12-12', config, request)
      throw new Error('Expected failure')
    } catch (error) {
      expect(error).toBeInstanceOf(CloudflareAnalyticsError)
      expect(error).toMatchObject({ reason: 'network' })
      expect(String(error)).not.toContain(config.token)
    }
  })

  test('rejects GraphQL errors even when partial data is present', async () => {
    await expect(run({ ...payload(), errors: [{ message: config.token }] })).rejects.toMatchObject({
      reason: 'graphql',
    })
  })

  test('rejects invalid JSON', async () => {
    const request = (async () => new Response('not json')) as FetchRequest
    await expect(fetchDay('2026-12-12', config, request)).rejects.toMatchObject({
      reason: 'invalid_response',
    })
  })

  test('rejects missing, extra, or mismatched accounts and incomplete data', async () => {
    for (const body of [
      {},
      null,
      { data: { viewer: { accounts: [] } } },
      { data: { viewer: { accounts: [{ accountTag: 'wrong', pageloads: [], vitals: [] }] } } },
      {
        data: {
          viewer: {
            accounts: [payload().data.viewer.accounts[0], payload().data.viewer.accounts[0]],
          },
        },
      },
      { data: { viewer: { accounts: [{ accountTag: config.accountId, pageloads: [] }] } } },
      payload([{ ...row(), dimensions: {} }]),
      payload([row(-1)]),
      payload([row(1, 2)]),
      payload([row(1, 1, {}, 0)]),
      payload([], [{ avg: { sampleInterval: 1 }, quantiles: {} }]),
    ]) {
      await expect(run(body)).rejects.toMatchObject({ reason: 'invalid_response' })
    }
  })
})
