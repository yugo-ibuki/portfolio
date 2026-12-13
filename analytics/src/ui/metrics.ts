import type { Breakdown, Daily } from '../types'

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
