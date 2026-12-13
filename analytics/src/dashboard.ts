import { isValidDay, shiftDay, todayJst } from './dates'
import { readDays } from './storage'
import type { DashboardData } from './types'

export const dashboardRange = (url: URL, now = new Date()) => {
  const days = url.searchParams.get('days') ?? '7'
  if (!['7', '28', '90'].includes(days)) throw new RangeError('Invalid date range')
  const today = todayJst(now)
  const yesterday = shiftDay(today, -1)
  const end = url.searchParams.get('end') ?? yesterday
  if (!isValidDay(end) || end > yesterday) throw new RangeError('Invalid date range')
  const start = shiftDay(end, 1 - Number(days))
  if (!isValidDay(start)) throw new RangeError('Invalid date range')
  const previousStart = shiftDay(start, -Number(days))
  const previousEnd = shiftDay(start, -1)
  if (!isValidDay(previousStart)) throw new RangeError('Invalid date range')
  return { start, end, today, previousStart, previousEnd }
}

export const hasCollectionCredentials = (env: Cloudflare.Env): boolean =>
  [env.ANALYTICS_ACCOUNT_ID, env.ANALYTICS_SITE_TAG, env.ANALYTICS_API_TOKEN].every(
    (value) => typeof value === 'string' && value.trim().length > 0
  )

export const loadDashboard = async (
  url: URL,
  env: Cloudflare.Env,
  isLocal: boolean,
  now = new Date()
): Promise<DashboardData> => {
  const { start, end, today, previousStart } = dashboardRange(url, now)
  const isDemo =
    !import.meta.env.PROD &&
    isLocal &&
    env.ANALYTICS_LOCAL_D1 !== 'true' &&
    !hasCollectionCredentials(env)
  const allDays = isDemo
    ? (await import('./demo')).demoDays(previousStart, end)
    : await readDays(env.DB, previousStart, end)
  return {
    start,
    end,
    today,
    isDemo,
    days: allDays.filter((day) => day.date >= start),
    previous: allDays.filter((day) => day.date < start),
  }
}
