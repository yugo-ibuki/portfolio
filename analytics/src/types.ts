export type Breakdown = {
  label: string
  value: number
}

export type Daily = {
  date: string
  collectedAt: string
  visits: number
  pageViews: number
  referrers: Breakdown[]
  entries: Breakdown[]
  pages: Breakdown[]
  countries: Breakdown[]
  devices: Breakdown[]
  browsers: Breakdown[]
  os: Breakdown[]
  lcpMs: number | null
  sampled: boolean | null // The dashboard export may omit the sampling interval.
}

// Totals per page and JST date. Never send page-view IDs to the dashboard.
export type EngagementRow = {
  date: string
  path: string
  views: number
  visibleMs: number
  scrollDepth: number
  githubClicks: number
  contactClicks: number
}

export type DashboardData = {
  start: string
  end: string
  today: string
  isDemo: boolean
  days: Daily[]
  previous: Daily[]
  engagement: EngagementRow[]
  githubProjects: (Breakdown & { date: string })[]
}
