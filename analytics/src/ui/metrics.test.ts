import { describe, expect, test } from 'bun:test'
import { aggregateEngagement, aggregateGithubProjects, visibleTime } from './metrics'
import type { Daily, EngagementRow } from '../types'
import { aggregate, calendarDays, collectionTime, comparison, sourceLabel } from './metrics'

const daily = (date: string, values: Partial<Daily> = {}): Daily => ({
  date,
  collectedAt: `${date}T15:05:00Z`,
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
  ...values,
})

describe('analytics display calculations', () => {
  test('retains all calendar slots across month and year boundaries', () => {
    expect(calendarDays('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ])
    expect(calendarDays('2028-02-28', '2028-03-01')).toHaveLength(3)
  })

  test('keeps unknown sources and combines raw labels without inventing sources', () => {
    const days = [
      daily('2026-12-01', {
        referrers: [
          { label: '', value: 4 },
          { label: 'example.com', value: 3 },
        ],
      }),
      daily('2026-12-03', {
        referrers: [
          { label: '', value: 1 },
          { label: 'example.com', value: 7 },
        ],
      }),
    ]
    expect(aggregate(days, 'referrers')).toEqual([
      { label: 'example.com', value: 10 },
      { label: '', value: 5 },
    ])
    expect(sourceLabel('')).toBe('参照元不明')
    expect(days).toHaveLength(2)
  })

  test('does not report a change rate from incomplete periods or a zero baseline', () => {
    expect(comparison(120, 100, false)).toBe('欠測のため比較なし')
    expect(comparison(120, 100, true)).toBe('前期間比 +20.0%')
    expect(comparison(10, 0, true)).toBe('前期間が0のため比較なし')
    expect(comparison(0, 0, true)).toBe('前期間と同じ')
  })

  test('formats collection timestamps in JST even across calendar dates', () => {
    expect(collectionTime('2026-12-12T15:05:00Z')).toBe('2026/12/13 00:05')
  })
})

const engagementRows: EngagementRow[] = [
  {
    date: '2026-12-12',
    path: '/',
    views: 1,
    visibleMs: 1000,
    scrollDepth: 90,
    githubClicks: 1,
    contactClicks: 0,
  },
  {
    date: '2026-12-13',
    path: '/works',
    views: 9,
    visibleMs: 18000,
    scrollDepth: 450,
    githubClicks: 3,
    contactClicks: 2,
  },
]

describe('independent engagement metrics', () => {
  test('weights time and maximum scroll depth by measured views, not by rows', () => {
    const { totals, pages } = aggregateEngagement(engagementRows)
    expect(totals).toEqual({
      views: 10,
      averageVisibleMs: 1900,
      averageScrollDepth: 54,
      githubClicks: 4,
      contactClicks: 2,
    })
    expect(pages[0]).toEqual({
      path: '/works',
      views: 9,
      averageVisibleMs: 2000,
      averageScrollDepth: 50,
      githubClicks: 3,
      contactClicks: 2,
    })
  })

  test('selects a JST date independently of the availability of Cloudflare days', () => {
    const { totals, pages } = aggregateEngagement(engagementRows, '2026-12-13')
    expect(totals?.views).toBe(9)
    expect(totals?.githubClicks).toBe(3)
    expect(pages.map((page) => page.path)).toEqual(['/works'])
  })

  test('keeps missing measurements distinct from actual zeros and undefined averages', () => {
    expect(aggregateEngagement([], null)).toEqual({ totals: null, pages: [] })
    expect(aggregateEngagement(engagementRows, '2026-12-14')).toEqual({ totals: null, pages: [] })
    const row = { ...engagementRows[0], views: 0, visibleMs: 0, scrollDepth: 0, githubClicks: 0 }
    expect(aggregateEngagement([row]).totals).toEqual({
      views: 0,
      averageVisibleMs: null,
      averageScrollDepth: null,
      githubClicks: 0,
      contactClicks: 0,
    })
  })

  test('combines a page across dates before calculating its averages', () => {
    const next = { ...engagementRows[1], path: '/' }
    expect(aggregateEngagement([engagementRows[0], next]).pages).toEqual([
      {
        path: '/',
        views: 10,
        averageVisibleMs: 1900,
        averageScrollDepth: 54,
        githubClicks: 4,
        contactClicks: 2,
      },
    ])
  })

  test('filters and totals GitHub destinations by the selected day', () => {
    const clicks = [
      { date: '2026-12-12', label: 'trev', value: 1 },
      { date: '2026-12-13', label: 'trev', value: 3 },
      { date: '2026-12-13', label: 'profile', value: 2 },
    ]
    expect(aggregateGithubProjects(clicks)).toEqual([
      { label: 'trev', value: 4 },
      { label: 'profile', value: 2 },
    ])
    expect(aggregateGithubProjects(clicks, '2026-12-13')).toEqual([
      { label: 'trev', value: 3 },
      { label: 'profile', value: 2 },
    ])
    expect(aggregateGithubProjects(clicks, '2026-12-14')).toEqual([])
  })

  test('formats missing time and minute boundaries without inventing zero durations', () => {
    expect(visibleTime(null)).toBe('—')
    expect(visibleTime(0)).toBe('0.0秒')
    expect(visibleTime(1900)).toBe('1.9秒')
    expect(visibleTime(119999)).toBe('2分0秒')
  })
})
