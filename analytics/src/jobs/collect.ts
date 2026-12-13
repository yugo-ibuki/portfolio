import { fetchDay, hasCollectionCredentials } from '../cloudflare'
import { shiftDay, todayJst } from '../dates'
import { readDays, saveDay } from '../storage'
import type { Daily } from '../types'

export const collectDaily = async (
  db: D1Database,
  now: Date,
  loadDay: (date: string) => Promise<Daily>
): Promise<void> => {
  const yesterday = shiftDay(todayJst(now), -1)
  // Six complete days leave headroom inside the provider's rolling seven-day window.
  const firstDay = shiftDay(yesterday, -5)
  const existing = new Set((await readDays(db, firstDay, yesterday)).map((day) => day.date))
  const failures: string[] = []

  for (let offset = 0; offset < 6; offset += 1) {
    const date = shiftDay(firstDay, offset)
    if (date !== yesterday && existing.has(date)) continue
    try {
      const day = await loadDay(date)
      if (day.date !== date) throw new Error('Collection date mismatch')
      await saveDay(db, day)
    } catch {
      // Provider errors may contain request details or secrets; only expose failed dates.
      failures.push(date)
    }
  }

  if (failures.length > 0) throw new Error(`Daily collection failed: ${failures.join(', ')}`)
}

export const handleScheduled = async (
  event: ScheduledController,
  env: Cloudflare.Env
): Promise<void> => {
  if (!hasCollectionCredentials(env)) throw new Error('Collection is not configured')
  await collectDaily(env.DB, new Date(event.scheduledTime), (date) =>
    fetchDay(date, {
      accountId: env.ANALYTICS_ACCOUNT_ID,
      siteTag: env.ANALYTICS_SITE_TAG,
      token: env.ANALYTICS_API_TOKEN,
    })
  )
}
