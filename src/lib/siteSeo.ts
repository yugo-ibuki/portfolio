import { siteNavigation } from '@/components/siteNavigation'
import { getSideWorkHref, internalSideWorks } from '@/content/background'

export const siteOrigin = 'https://y-ibuki91.app'

export const canonicalUrl = (pathname: string) => new URL(pathname, siteOrigin).href

export const publishedPagePaths = [
  ...siteNavigation.map(({ href }) => href),
  ...internalSideWorks.map(getSideWorkHref),
  '/works/swinwin',
]
