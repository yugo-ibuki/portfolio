const DAY_MS = 24 * 60 * 60 * 1000
const JST_OFFSET_MS = 9 * 60 * 60 * 1000

// The contribution calendar's annual, local Date range cannot supply exact JST UTC bounds.
export const todayJst = (now: Date): string =>
  new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10)

export const isValidDay = (day: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const date = new Date(`${day}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day
}

const requireDay = (day: string): void => {
  if (!isValidDay(day)) throw new Error('Invalid calendar date')
}

export const shiftDay = (day: string, delta: number): string => {
  requireDay(day)
  if (!Number.isInteger(delta)) throw new Error('Invalid calendar day offset')
  return new Date(new Date(`${day}T00:00:00.000Z`).getTime() + delta * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

export const dayBounds = (day: string): { start: string; end: string } => {
  requireDay(day)
  const start = new Date(`${day}T00:00:00.000+09:00`).getTime()
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + DAY_MS).toISOString(),
  }
}
