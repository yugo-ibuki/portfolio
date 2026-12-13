import { dayBounds, shiftDay } from './dates'
import type { Breakdown, Daily } from './types'

// Keep the same fictional day stable when switching between dashboard periods.
export function demoDays(start: string, end: string): Daily[] {
  const days: Daily[] = []
  for (let date = start; date <= end; date = shiftDay(date, 1)) {
    const seed = Math.floor(Date.parse(date) / 86_400_000)
    const visits = 8 + Math.round(6 * (1 + Math.sin(seed))) + (seed % 11 === 0 ? 18 : 0)
    const pageViews = visits * 2 + (seed % 7)
    const split = (count: number, labels: string[], shares: number[]): Breakdown[] => {
      let remaining = count
      return labels.map((label, index) => {
        const value = index === labels.length - 1 ? remaining : Math.round(shares[index] * count)
        remaining -= value
        return { label, value }
      })
    }
    days.push({
      date,
      collectedAt: new Date(Date.parse(dayBounds(date).end) + 3_600_000).toISOString(),
      visits,
      pageViews,
      referrers: split(
        visits,
        ['', 'www.google.com', 'github.com', 't.co'],
        [0.4 + 0.08 * Math.cos(seed), 0.25, 0.16]
      ),
      entries: split(visits, ['/', '/works', '/articles'], [0.53, 0.29]),
      pages: split(
        pageViews,
        ['/works', '/', '/articles', '/background', '/works/trev'],
        [0.34, 0.29, 0.17, 0.1]
      ),
      countries: split(visits, ['JP', 'US', 'SG'], [0.7, 0.19]),
      devices: split(visits, ['Desktop', 'Mobile'], [0.68]),
      browsers: split(visits, ['Chrome', 'Safari', 'Firefox'], [0.67, 0.24]),
      os: split(visits, ['MacOSX', 'Windows', 'iOS', 'Android'], [0.4, 0.28, 0.22]),
      lcpMs: 950 + Math.round(590 * (1 + Math.sin(seed * 3))),
      sampled: false,
    })
  }
  return days
}

export function demoEngagement(days: Daily[]) {
  const engagement = days.flatMap((day) =>
    day.pages.map(({ label: path, value: views }, index) => ({
      date: day.date,
      path,
      views,
      visibleMs: views * (16_000 + 13_500 * index),
      scrollDepth: views * (39 + 12 * index),
      githubClicks: path.startsWith('/works') ? Math.floor(views / 3) : 0,
      contactClicks: path === '/' && views >= 10 ? 1 : 0,
    }))
  )
  const githubProjects = engagement
    .filter((page) => page.githubClicks > 0)
    .map((page) => ({
      date: page.date,
      label: page.path === '/works/trev' ? 'trev' : 'unitmux',
      value: page.githubClicks,
    }))
  return { engagement, githubProjects }
}
