import type { Daily, DashboardData } from './types'

export const saveDay = async (db: D1Database, day: Daily): Promise<void> => {
  await db
    .prepare(
      `INSERT INTO daily_analytics (date, data) VALUES (?, ?)
       ON CONFLICT(date) DO UPDATE SET data = excluded.data`
    )
    .bind(day.date, JSON.stringify(day))
    .run()
}

export const readDays = async (db: D1Database, start: string, end: string): Promise<Daily[]> => {
  const { results } = await db
    .prepare('SELECT data FROM daily_analytics WHERE date >= ? AND date <= ? ORDER BY date ASC')
    .bind(start, end)
    .all<{ data: string }>()
  return results.map((row) => JSON.parse(row.data) as Daily)
}

// Keep the two breakdowns in one snapshot. Joining json_each into the page
// totals would count a view once for each GitHub destination it opened.
export const readEngagement = async (
  db: D1Database,
  start: string,
  end: string
): Promise<Pick<DashboardData, 'engagement' | 'githubProjects'>> => {
  const [pages, projects] = await db.batch([
    db
      .prepare(
        `SELECT date, path, COUNT(*) AS views, SUM(visible_ms) AS visibleMs,
                SUM(scroll_depth) AS scrollDepth, SUM(contact_clicks) AS contactClicks,
                SUM(COALESCE((SELECT SUM(value) FROM json_each(github_clicks)), 0)) AS githubClicks
         FROM page_engagement WHERE date BETWEEN ? AND ?
         GROUP BY date, path ORDER BY date, path`
      )
      .bind(start, end),
    db
      .prepare(
        `SELECT p.date, click.key AS label, SUM(click.value) AS value
         FROM page_engagement p, json_each(p.github_clicks) click
         WHERE p.date BETWEEN ? AND ?
         GROUP BY p.date, click.key ORDER BY p.date, click.key`
      )
      .bind(start, end),
  ])
  return {
    engagement: pages.results as DashboardData['engagement'],
    githubProjects: projects.results as DashboardData['githubProjects'],
  }
}
