import { createFileRoute } from '@tanstack/react-router'
import { trev } from '@/content/works'
import { canonicalUrl } from '@/lib/siteSeo'
import TrevPage from '@/pages/TrevPage'

export const Route = createFileRoute('/works_/trev')({
  head: () => ({
    meta: [
      { title: 'trev Terminal Git Diff Reviewer | Yugo Ibuki' },
      { name: 'description', content: trev.description },
    ],
    links: [{ rel: 'canonical', href: canonicalUrl(trev.aboutHref) }],
  }),
  component: TrevPage,
})
