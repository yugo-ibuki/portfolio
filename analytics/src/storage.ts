import type { Daily } from './types'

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
