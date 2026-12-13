import { z } from 'zod'
import { dayBounds } from './dates'
import type { Breakdown, Daily } from './types'

export const hasCollectionCredentials = (env: Cloudflare.Env): boolean =>
  [env.ANALYTICS_ACCOUNT_ID, env.ANALYTICS_SITE_TAG, env.ANALYTICS_API_TOKEN].every(
    (value) => typeof value === 'string' && value.trim().length > 0
  )

const GROUP_LIMIT = 10_000
const HOST = 'y-ibuki91.app'
const filter = `{
  siteTag: $siteTag
  requestHost: "${HOST}"
  bot: 0
  datetime_geq: $start
  datetime_lt: $end
}`

// GitHub's contribution adapter has a different response contract and no grouped
// analytics validation; sharing it would hide the completeness and privacy checks.
const QUERY = `query DailyAnalytics($accountTag: string!, $siteTag: string!, $start: Time!, $end: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      accountTag
      pageloads: rumPageloadEventsAdaptiveGroups(limit: ${GROUP_LIMIT}, filter: ${filter}) {
        count
        sum { visits }
        avg { sampleInterval }
        dimensions {
          refererHost
          requestPath
          countryName
          deviceType
          userAgentBrowser
          userAgentOS
        }
      }
      vitals: rumWebVitalsEventsAdaptiveGroups(limit: 1, filter: ${filter}) {
        avg { sampleInterval }
        quantiles { largestContentfulPaintP75 }
      }
    }
  }
}`

const nonnegative = z.number().int().nonnegative()
const sampling = z.object({ sampleInterval: z.number().finite().min(1) })
const pageload = z.object({
  count: nonnegative,
  sum: z.object({ visits: nonnegative }),
  avg: sampling,
  dimensions: z.object({
    refererHost: z.string(),
    requestPath: z.string(),
    countryName: z.string(),
    deviceType: z.string(),
    userAgentBrowser: z.string(),
    userAgentOS: z.string(),
  }),
})
const responseSchema = z.object({
  data: z.object({
    viewer: z.object({
      accounts: z.array(
        z.object({
          accountTag: z.string(),
          pageloads: z.array(pageload),
          vitals: z.array(
            z.object({
              avg: sampling,
              quantiles: z.object({ largestContentfulPaintP75: z.number().int() }),
            })
          ),
        })
      ),
    }),
  }),
})

type FailureReason =
  | 'configuration'
  | 'network'
  | 'http'
  | 'graphql'
  | 'invalid_response'
  | 'truncated'

export class CloudflareAnalyticsError extends Error {
  constructor(
    readonly reason: FailureReason,
    readonly status?: number
  ) {
    // Upstream messages and request configuration can contain credentials or URLs.
    super('Cloudflare analytics request failed')
  }
}

const sanitizeLabel = (label: string): string => label.split(/[?#]/, 1)[0]

const add = (values: Map<string, number>, label: string, value: number): void => {
  if (value === 0) return
  const total = (values.get(label) ?? 0) + value
  if (!Number.isFinite(total)) throw new CloudflareAnalyticsError('invalid_response')
  values.set(label, total)
}

const breakdown = (values: Map<string, number>): Breakdown[] =>
  [...values]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))

export async function fetchDay(
  date: string,
  config: { accountId: string; siteTag: string; token: string },
  request: (input: string, init: RequestInit) => Promise<Response> = fetch
): Promise<Daily> {
  if (
    [config.accountId, config.siteTag, config.token].some(
      (value) => typeof value !== 'string' || !value.trim()
    )
  ) {
    throw new CloudflareAnalyticsError('configuration')
  }
  const bounds = dayBounds(date)
  const response = await request('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        accountTag: config.accountId,
        siteTag: config.siteTag,
        ...bounds,
      },
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {
    throw new CloudflareAnalyticsError('network')
  })
  if (!response.ok) throw new CloudflareAnalyticsError('http', response.status)
  const payload: unknown = await response.json().catch(() => {
    throw new CloudflareAnalyticsError('invalid_response', response.status)
  })
  if (payload && typeof payload === 'object' && 'errors' in payload && payload.errors != null) {
    if (!Array.isArray(payload.errors) || payload.errors.length > 0) {
      throw new CloudflareAnalyticsError('graphql', response.status)
    }
  }
  const parsed = responseSchema.safeParse(payload)
  if (!parsed.success) throw new CloudflareAnalyticsError('invalid_response', response.status)
  const accounts = parsed.data.data.viewer.accounts
  const account = accounts[0]
  if (
    accounts.length !== 1 ||
    account.accountTag !== config.accountId ||
    account.vitals.length > 1
  ) {
    throw new CloudflareAnalyticsError('invalid_response', response.status)
  }
  if (account.pageloads.length >= GROUP_LIMIT) throw new CloudflareAnalyticsError('truncated')

  const referrers = new Map<string, number>()
  const entries = new Map<string, number>()
  const pages = new Map<string, number>()
  const countries = new Map<string, number>()
  const devices = new Map<string, number>()
  const browsers = new Map<string, number>()
  const os = new Map<string, number>()
  let visits = 0
  let pageViews = 0
  let isSampled = false
  // Cross-dimension groups are reduced immediately and never stored in Daily.
  for (const row of account.pageloads) {
    if (row.sum.visits > row.count) throw new CloudflareAnalyticsError('invalid_response')
    const dimension = row.dimensions
    const path = sanitizeLabel(dimension.requestPath)
    visits += row.sum.visits
    pageViews += row.count
    isSampled ||= row.avg.sampleInterval > 1
    add(referrers, sanitizeLabel(dimension.refererHost), row.sum.visits)
    add(entries, path, row.sum.visits)
    add(pages, path, row.count)
    add(countries, dimension.countryName, row.sum.visits)
    add(devices, dimension.deviceType, row.sum.visits)
    add(browsers, dimension.userAgentBrowser, row.sum.visits)
    add(os, dimension.userAgentOS, row.sum.visits)
  }
  if (!Number.isFinite(visits) || !Number.isFinite(pageViews)) {
    throw new CloudflareAnalyticsError('invalid_response')
  }
  const vital = account.vitals[0]
  isSampled ||= Boolean(vital && vital.avg.sampleInterval > 1)
  const lcp = vital?.quantiles.largestContentfulPaintP75
  return {
    date,
    collectedAt: new Date().toISOString(),
    visits,
    pageViews,
    referrers: breakdown(referrers),
    entries: breakdown(entries),
    pages: breakdown(pages),
    countries: breakdown(countries),
    devices: breakdown(devices),
    browsers: breakdown(browsers),
    os: breakdown(os),
    lcpMs: lcp === undefined || lcp < 0 ? null : lcp / 1000,
    sampled: isSampled,
  }
}
