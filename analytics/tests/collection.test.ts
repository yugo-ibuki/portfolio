import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { dayBounds, isValidDay, shiftDay, todayJst } from '../src/dates'
import { collectDaily } from '../src/jobs/collect'
import { readDays, readEngagement, saveDay } from '../src/storage'
import type { Daily } from '../src/types'

const migration = await Bun.file(
  new URL('../migrations/0001_daily_analytics.sql', import.meta.url)
).text()
const engagementMigration = await Bun.file(
  new URL('../migrations/0002_page_engagement.sql', import.meta.url)
).text()
let sqlite: Database
let db: D1Database

beforeEach(() => {
  sqlite = new Database(':memory:')
  sqlite.exec(migration)
  sqlite.exec(engagementMigration)
  // Run production SQL against SQLite, adapting only D1's async statement interface.
  db = {
    batch: (statements: D1PreparedStatement[]) => Promise.all(statements.map((s) => s.all())),
    prepare: (sql: string) => ({
      bind: (...values: string[]) => ({
        run: async () => sqlite.query(sql).run(...values),
        all: async () => ({ results: sqlite.query(sql).all(...values) }),
      }),
    }),
  } as unknown as D1Database
})

afterEach(() => sqlite.close())

const daily = (date: string, visits = 3): Daily => ({
  date,
  collectedAt: '2026-12-12T16:00:00.000Z',
  visits,
  pageViews: visits * 2,
  referrers: [{ label: 'example.com', value: visits }],
  entries: [],
  pages: [],
  countries: [],
  devices: [],
  browsers: [],
  os: [],
  lcpMs: null,
  sampled: false,
})
const now = new Date('2026-12-12T16:00:00.000Z') // 2026-12-13 01:00 JST

describe('JST calendar dates', () => {
  test('switches date exactly at JST midnight', () => {
    expect(todayJst(new Date('2026-12-12T14:59:59.999Z'))).toBe('2026-12-12')
    expect(todayJst(new Date('2026-12-12T15:00:00.000Z'))).toBe('2026-12-13')
  })

  test('returns inclusive/exclusive UTC boundaries across year end', () => {
    expect(dayBounds('2027-01-01')).toEqual({
      start: '2026-12-31T15:00:00.000Z',
      end: '2027-01-01T15:00:00.000Z',
    })
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
    expect(shiftDay('2024-02-28', 1)).toBe('2024-02-29')
  })

  test('rejects normalized, impossible, or malformed dates', () => {
    for (const date of ['2026-02-29', '2026-02-31', '2026-13-01', '2026-1-01', 'bad']) {
      expect(isValidDay(date)).toBe(false)
      expect(() => dayBounds(date)).toThrow('Invalid calendar date')
    }
    expect(isValidDay('2024-02-29')).toBe(true)
  })
})

describe('daily persistence', () => {
  test('returns no rows for missing data without zero filling', async () => {
    expect(await readDays(db, '2026-12-01', '2026-12-12')).toEqual([])
  })

  test('upserts whole aggregates and reads an inclusive ordered range', async () => {
    await saveDay(db, daily('2026-12-12'))
    await saveDay(db, daily('2026-12-10'))
    await saveDay(db, daily('2026-12-09'))
    await saveDay(db, daily('2026-12-12', 7))
    expect(await readDays(db, '2026-12-10', '2026-12-12')).toEqual([
      daily('2026-12-10'),
      daily('2026-12-12', 7),
    ])
  })
})

describe('page engagement', () => {
  test('sums each view once with multiple or no GitHub targets and no daily import', async () => {
    sqlite.exec(`INSERT INTO page_engagement
      (view_id, date, path, seq, visible_ms, scroll_depth, github_clicks, contact_clicks) VALUES
      ('a', '2026-12-10', '/', 3, 2400, 40, '{"profile":1,"trev":2}', 1),
      ('b', '2026-12-10', '/', 1, 1000, 20, '{}', 0),
      ('c', '2026-12-10', '/works', 1, 5000, 80, '{"trev":1}', 0),
      ('d', '2026-12-11', '/', 1, 100, 0, '{}', 0),
      ('e', '2026-12-12', '/', 1, 500, 50, '{"profile":3}', 1)`)
    const data = await readEngagement(db, '2026-12-10', '2026-12-11')
    expect(data.engagement).toEqual([
      {
        date: '2026-12-10',
        path: '/',
        views: 2,
        visibleMs: 3400,
        scrollDepth: 60,
        githubClicks: 3,
        contactClicks: 1,
      },
      {
        date: '2026-12-10',
        path: '/works',
        views: 1,
        visibleMs: 5000,
        scrollDepth: 80,
        githubClicks: 1,
        contactClicks: 0,
      },
      {
        date: '2026-12-11',
        path: '/',
        views: 1,
        visibleMs: 100,
        scrollDepth: 0,
        githubClicks: 0,
        contactClicks: 0,
      },
    ])
    expect(data.githubProjects).toEqual([
      { date: '2026-12-10', label: 'profile', value: 1 },
      { date: '2026-12-10', label: 'trev', value: 3 },
    ])
    expect(await readEngagement(db, '2026-12-08', '2026-12-09')).toEqual({
      engagement: [],
      githubProjects: [],
    })
  })
})

describe('daily collection', () => {
  test('fetches only the six fully completed days on an empty database', async () => {
    const fetched: string[] = []
    await collectDaily(db, now, async (date) => {
      fetched.push(date)
      return daily(date)
    })
    expect(fetched).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ])
    expect(await readDays(db, '2026-12-01', '2026-12-13')).toHaveLength(6)
  })

  test('always refreshes yesterday without double counting repeated runs', async () => {
    await collectDaily(db, now, async (date) => daily(date))
    const fetched: string[] = []
    await collectDaily(db, now, async (date) => {
      fetched.push(date)
      return daily(date, 9)
    })
    expect(fetched).toEqual(['2026-12-12'])
    expect(await readDays(db, '2026-12-12', '2026-12-12')).toEqual([daily('2026-12-12', 9)])
    expect(await readDays(db, '2026-12-07', '2026-12-12')).toHaveLength(6)
  })

  test('recovers gaps, preserves successes after failure, and sanitizes errors', async () => {
    await saveDay(db, daily('2026-12-07'))
    await saveDay(db, daily('2026-12-12', 8))
    const fetched: string[] = []
    await expect(
      collectDaily(db, now, async (date) => {
        fetched.push(date)
        if (date === '2026-12-09' || date === '2026-12-12') {
          throw new Error('secret API token in provider response')
        }
        return daily(date, 5)
      })
    ).rejects.toThrow('Daily collection failed: 2026-12-09, 2026-12-12')
    expect(fetched).toEqual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'])
    expect(await readDays(db, '2026-12-07', '2026-12-12')).toEqual([
      daily('2026-12-07'),
      daily('2026-12-08', 5),
      daily('2026-12-10', 5),
      daily('2026-12-11', 5),
      daily('2026-12-12', 8),
    ])
    const retries: string[] = []
    await collectDaily(db, now, async (date) => {
      retries.push(date)
      return daily(date)
    })
    expect(retries).toEqual(['2026-12-09', '2026-12-12'])
  })

  test('does not save a result for an unexpected date', async () => {
    await expect(collectDaily(db, now, async () => daily('2026-12-13'))).rejects.toThrow(
      'Daily collection failed:'
    )
    expect(await readDays(db, '2026-12-01', '2026-12-13')).toEqual([])
  })

  test('uses the completed day on either side of JST midnight', async () => {
    const before: string[] = []
    await collectDaily(db, new Date('2026-12-12T14:59:59.999Z'), async (date) => {
      before.push(date)
      return daily(date)
    })
    expect(before.at(-1)).toBe('2026-12-11')
    const after: string[] = []
    await collectDaily(db, new Date('2026-12-12T15:00:00.000Z'), async (date) => {
      after.push(date)
      return daily(date)
    })
    expect(after).toEqual(['2026-12-12'])
  })
})
