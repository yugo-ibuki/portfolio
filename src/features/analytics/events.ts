import { profile } from '@/content/profile'
import { works } from '@/content/works'
import { publishedPagePaths } from '@/lib/siteSeo'

// A new ID is generated for each page view. It never identifies a visitor across pages.
export type PageEngagement = {
  viewId: string
  path: string
  seq: number
  visibleMs: number
  scrollDepth: number
  githubClicks: Record<string, number>
  contactClicks: number
}

export const isPublishedPath = (path: string) => publishedPagePaths.includes(path)

const github = new URL(profile.github)
const repositories = works.flatMap(({ github: url }) => (url ? [new URL(url).pathname] : []))
export const githubProjects: readonly string[] = [
  'profile',
  ...repositories.map((path) => path.split('/').at(-1)!),
]

export const githubProject = (href: string): string | undefined => {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return
  }
  if (url.origin !== github.origin || url.username || url.password) return
  const path = url.pathname.replace(/\/$/, '')
  if (path === github.pathname) return 'profile'
  const repo = repositories.find((base) => path === base || path.startsWith(`${base}/`))
  return repo?.split('/').at(-1)
}
