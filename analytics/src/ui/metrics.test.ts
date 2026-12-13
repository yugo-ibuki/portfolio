import { describe, expect, test } from 'bun:test'
import type { Daily } from '../types'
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
