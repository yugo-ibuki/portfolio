import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { handleEventRequest } from './ingest'
import { githubProjects, type PageEngagement } from './events'
import { siteOrigin } from '@/lib/siteSeo'

const event: PageEngagement = {
  viewId: '64cb0ccc-5597-42b8-aea0-6d6cc69562e3',
  path: '/',
  seq: 1,
  visibleMs: 1500,
  scrollDepth: 40,
  githubClicks: { [githubProjects[0]]: 1 },
  contactClicks: 0,
}

// Happy DOM strips Origin during construction, unlike incoming Worker requests.
const createRequest = (url: string, init: RequestInit | Request = {}): Request => {
  const request = new Request(url, init)
  new Headers(init.headers).forEach((value, name) => request.headers.set(name, value))
  return request
}

const makeRequest = (body: unknown = event, headers: Record<string, string> = {}) =>
  createRequest(`${siteOrigin}/api/events`, {
    method: 'POST',
    headers: { Origin: siteOrigin, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

let sqlite: Database
let db: D1Database
beforeEach(async () => {
  sqlite = new Database(':memory:')
  sqlite.exec(
    await Bun.file(
      `${import.meta.dir}/../../../analytics/migrations/0002_page_engagement.sql`
    ).text()
  )
  db = {
    prepare: (sql: string) => ({
      bind: (...values: (string | number)[]) => ({
        run: async () => {
          sqlite.query(sql).run(...values)
          return { success: true }
        },
      }),
    }),
  } as unknown as D1Database
})
afterEach(() => sqlite.close())

const rows = () =>
  sqlite.query('SELECT * FROM page_engagement').all() as {
    view_id: string
    date: string
    path: string
    seq: number
    visible_ms: number
    scroll_depth: number
    github_clicks: string
    contact_clicks: number
  }[]
const ingest = (body: unknown = event, now = new Date('2026-12-12T15:00:00Z')) =>
  handleEventRequest(makeRequest(body), { ANALYTICS_DB: db }, now)

describe('engagement ingestion', () => {
  test('stores only the snapshot fields with JST receipt date and replies without data', async () => {
    const result = await ingest()
    expect(result.status).toBe(204)
    expect(result.headers.get('Cache-Control')).toBe('no-store')
    expect(await result.text()).toBe('')
    expect(rows()).toEqual([
      {
        view_id: event.viewId,
        date: '2026-12-13',
        path: '/',
        seq: 1,
        visible_ms: 1500,
        scroll_depth: 40,
        github_clicks: JSON.stringify(event.githubClicks),
        contact_clicks: 0,
      },
    ])
    expect(
      sqlite.query("SELECT name FROM sqlite_master WHERE type = 'index'").all()
    ).toContainEqual({ name: 'page_engagement_date_path' })
  })

  test('updates only newer sequence numbers and keeps the first receipt date', async () => {
    await ingest(event, new Date('2026-12-12T14:59:59.999Z'))
    await ingest({
      ...event,
      seq: 3,
      visibleMs: 9000,
      scrollDepth: 100,
      githubClicks: {},
      contactClicks: 2,
    })
    await ingest({ ...event, seq: 2, visibleMs: 2500 })
    await ingest(event)
    await ingest({ ...event, seq: 3, visibleMs: 8000 })
    expect(rows()).toEqual([
      {
        view_id: event.viewId,
        date: '2026-12-12',
        path: '/',
        seq: 3,
        visible_ms: 9000,
        scroll_depth: 100,
        github_clicks: '{}',
        contact_clicks: 2,
      },
    ])
  })

  test('prevents a view ID from moving to another published path', async () => {
    await ingest()
    expect((await ingest({ ...event, path: '/works', seq: 2 })).status).toBe(204)
    expect(rows()[0].path).toBe('/')
    expect(rows()[0].seq).toBe(1)
  })

  test('accepts the integer boundary values and empty click object', async () => {
    expect(
      (
        await ingest({
          ...event,
          visibleMs: 86_400_000,
          scrollDepth: 100,
          githubClicks: {},
          contactClicks: 10_000,
        })
      ).status
    ).toBe(204)
    expect(
      (
        await ingest({
          ...event,
          seq: 2,
          visibleMs: 0,
          scrollDepth: 0,
          githubClicks: { [githubProjects[0]]: 10_000 },
        })
      ).status
    ).toBe(204)
  })

  test('rejects unknown fields, non-public paths, arbitrary URLs, and invalid values', async () => {
    for (const body of [
      { ...event, ip: '127.0.0.1' },
      { ...event, viewId: 'not-a-uuid' },
      { ...event, viewId: '64cb0ccc-5597-12b8-aea0-6d6cc69562e3' },
      { ...event, path: '/does-not-exist' },
      { ...event, path: '/?token=secret' },
      { ...event, path: '/#secret' },
      { ...event, path: `${siteOrigin}/` },
      { ...event, seq: 0 },
      { ...event, seq: 1.5 },
      { ...event, visibleMs: -1 },
      { ...event, visibleMs: 86_400_001 },
      { ...event, scrollDepth: 101 },
      { ...event, scrollDepth: 1.5 },
      { ...event, githubClicks: { unknown: 1 } },
      { ...event, githubClicks: JSON.parse('{\"__proto__\":1}') },
      { ...event, githubClicks: { 'https://github.com/someone/repo': 1 } },
      { ...event, githubClicks: { profile: 0 } },
      { ...event, githubClicks: { profile: 10_001 } },
      { ...event, contactClicks: -1 },
      { ...event, contactClicks: 10_001 },
      { ...event, contactClicks: '1' },
      [],
      null,
    ]) {
      expect((await ingest(body)).status).toBe(400)
    }
    expect(rows()).toEqual([])
  })

  test('rejects missing and foreign origins, methods, URL queries, and non-JSON', async () => {
    const missingOrigin = makeRequest()
    missingOrigin.headers.delete('Origin')
    for (const request of [
      missingOrigin,
      makeRequest(event, { Origin: 'null' }),
      makeRequest(event, { Origin: 'https://y-ibuki91.app.attacker.example' }),
    ])
      expect((await handleEventRequest(request, { ANALYTICS_DB: db })).status).toBe(403)
    for (const method of ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']) {
      const result = await handleEventRequest(
        createRequest(`${siteOrigin}/api/events`, { method }),
        {
          ANALYTICS_DB: db,
        }
      )
      expect(result.status).toBe(405)
      expect(result.headers.get('Allow')).toBe('POST')
      expect(await result.text()).toBe('')
    }
    expect(
      (
        await handleEventRequest(
          createRequest(`${siteOrigin}/api/events?secret=1`, makeRequest()),
          {
            ANALYTICS_DB: db,
          }
        )
      ).status
    ).toBe(400)
    expect(
      (
        await handleEventRequest(makeRequest(event, { 'Content-Type': 'text/plain' }), {
          ANALYTICS_DB: db,
        })
      ).status
    ).toBe(415)
    expect(rows()).toEqual([])
  })

  test('allows only explicitly matched loopback origins in development builds', async () => {
    for (const origin of ['http://127.0.0.1:3000', 'http://localhost:3000']) {
      const local = () =>
        createRequest(`${origin}/api/events`, makeRequest(event, { Origin: origin }))
      expect(
        (await handleEventRequest(local(), { ANALYTICS_DB: db }, undefined, true)).status
      ).toBe(204)
      expect(
        (await handleEventRequest(local(), { ANALYTICS_DB: db }, undefined, false)).status
      ).toBe(403)
    }
    const mismatched = createRequest(
      'http://localhost:3000/api/events',
      makeRequest(event, { Origin: 'http://127.0.0.1:3000' })
    )
    expect(
      (await handleEventRequest(mismatched, { ANALYTICS_DB: db }, undefined, true)).status
    ).toBe(403)
    const wrongPort = createRequest(
      'http://localhost:3001/api/events',
      makeRequest(event, { Origin: 'http://localhost:3001' })
    )
    expect(
      (await handleEventRequest(wrongPort, { ANALYTICS_DB: db }, undefined, true)).status
    ).toBe(403)
  })

  test('limits actual streamed body bytes regardless of Content-Length', async () => {
    const chunk = new TextEncoder().encode('あ'.repeat(800))
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(chunk)
        controller.enqueue(chunk)
        controller.close()
      },
    })
    const request = createRequest(`${siteOrigin}/api/events`, {
      method: 'POST',
      headers: { Origin: siteOrigin, 'Content-Type': 'application/json', 'Content-Length': '1' },
      body: stream,
    })
    expect((await handleEventRequest(request, { ANALYTICS_DB: db })).status).toBe(413)
    expect(rows()).toEqual([])
  })

  test('rejects malformed JSON, invalid UTF-8, empty, and broken streams', async () => {
    for (const body of ['{broken', '', new Uint8Array([0xff])]) {
      const request = createRequest(`${siteOrigin}/api/events`, {
        method: 'POST',
        headers: { Origin: siteOrigin, 'Content-Type': 'application/json' },
        body,
      })
      expect((await handleEventRequest(request, { ANALYTICS_DB: db })).status).toBe(400)
    }
    const request = createRequest(`${siteOrigin}/api/events`, {
      method: 'POST',
      headers: { Origin: siteOrigin, 'Content-Type': 'application/json' },
      body: new ReadableStream({
        start(controller) {
          controller.error(new Error('secret'))
        },
      }),
    })
    expect((await handleEventRequest(request, { ANALYTICS_DB: db })).status).toBe(400)
    expect(rows()).toEqual([])
  })

  test('returns a private no-store failure for missing or failed storage', async () => {
    for (const env of [
      {},
      {
        ANALYTICS_DB: {
          prepare() {
            throw new Error('private database details')
          },
        } as unknown as D1Database,
      },
      {
        ANALYTICS_DB: {
          prepare: () => ({ bind: () => ({ run: async () => ({ success: false }) }) }),
        } as unknown as D1Database,
      },
    ]) {
      const result = await handleEventRequest(makeRequest(), env)
      expect(result.status).toBe(503)
      expect(result.headers.get('Cache-Control')).toBe('no-store')
      expect(await result.text()).toBe('')
    }
  })
})
