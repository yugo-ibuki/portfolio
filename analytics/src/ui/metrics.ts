import type { Breakdown, Daily, EngagementRow } from '../types'

export const number = (value: number) => new Intl.NumberFormat('ja-JP').format(value)
export const sourceLabel = (label: string) => label.trim() || '参照元不明'
export const sum = (days: Daily[], key: 'visits' | 'pageViews') =>
  days.reduce((total, day) => total + day[key], 0)

// The site's existing formatDate handles month-only career dates. Analytics needs
// complete calendar dates and a fixed JST timezone, so it uses its own formatter.
export const fullDate = (date: string) => date.replaceAll('-', '/')
export const shortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`
export const collectionTime = (date: string) =>
  new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date))

export function calendarDays(start: string, end: string): string[] {
  const result: string[] = []
  const cursor = new Date(`${start}T00:00:00Z`)
  const last = new Date(`${end}T00:00:00Z`)
  while (cursor <= last) {
    result.push(cursor.toISOString().slice(0, 10))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return result
}

export function aggregate(
  days: Daily[],
  key: 'referrers' | 'entries' | 'pages' | 'countries' | 'devices' | 'browsers' | 'os'
): Breakdown[] {
  const totals = new Map<string, number>()
  days.forEach((day) =>
    day[key].forEach(({ label, value }) => {
      totals.set(label, (totals.get(label) ?? 0) + value)
    })
  )
  return [...totals]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

export function comparison(current: number, previous: number, complete: boolean): string {
  if (!complete) return '欠測のため比較なし'
  if (previous === 0) return current === 0 ? '前期間と同じ' : '前期間が0のため比較なし'
  const percent = ((current - previous) / previous) * 100
  return `前期間比 ${percent > 0 ? '+' : ''}${percent.toFixed(1)}%`
}

export type EngagementTotals = {
  views: number
  averageVisibleMs: number | null
  averageScrollDepth: number | null
  githubClicks: number
  contactClicks: number
}

// aggregate() above combines Cloudflare count breakdowns. Engagement stores
// summed time and depth, so averages must use its own measured view counts.
export function aggregateEngagement(rows: EngagementRow[], date: string | null = null) {
  const scoped = date ? rows.filter((row) => row.date === date) : rows
  const summarize = (items: typeof rows): EngagementTotals | null => {
    if (!items.length) return null
    const total = items.reduce(
      (result, row) => ({
        views: result.views + row.views,
        visibleMs: result.visibleMs + row.visibleMs,
        scrollDepth: result.scrollDepth + row.scrollDepth,
        githubClicks: result.githubClicks + row.githubClicks,
        contactClicks: result.contactClicks + row.contactClicks,
      }),
      { views: 0, visibleMs: 0, scrollDepth: 0, githubClicks: 0, contactClicks: 0 }
    )
    return {
      views: total.views,
      averageVisibleMs: total.views > 0 ? total.visibleMs / total.views : null,
      averageScrollDepth: total.views > 0 ? total.scrollDepth / total.views : null,
      githubClicks: total.githubClicks,
      contactClicks: total.contactClicks,
    }
  }
  const byPath = new Map<string, typeof rows>()
  scoped.forEach((row) => byPath.set(row.path, [...(byPath.get(row.path) ?? []), row]))
  return {
    totals: summarize(scoped),
    pages: [...byPath]
      .map(([path, items]) => ({ path, ...summarize(items)! }))
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path)),
  }
}

// aggregate() expects nested Cloudflare daily breakdowns; click destinations are
// independent date/label rows and must remain available on Cloudflare missing days.
export function aggregateGithubProjects(
  rows: { date: string; label: string; value: number }[],
  date: string | null = null
): Breakdown[] {
  const totals = new Map<string, number>()
  rows
    .filter((row) => !date || row.date === date)
    .forEach((row) => totals.set(row.label, (totals.get(row.label) ?? 0) + row.value))
  return [...totals]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

export function visibleTime(milliseconds: number | null): string {
  if (milliseconds === null) return '—'
  if (milliseconds < 60000) return `${(milliseconds / 1000).toFixed(1)}秒`
  const seconds = Math.round(milliseconds / 1000)
  return `${Math.floor(seconds / 60)}分${seconds % 60}秒`
}
