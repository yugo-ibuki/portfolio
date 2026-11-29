import { canonicalUrl } from '@/lib/siteSeo'
import { createFileRoute } from '@tanstack/react-router'
import WorksPage from '@/pages/WorksPage'

export const Route = createFileRoute('/works')({
  head: () => ({
    links: [{ rel: 'canonical', href: canonicalUrl('/works') }],
    meta: [
      { title: 'AI & Web Projects | Yugo Ibuki' },
      {
        name: 'description',
        content:
          'Explore projects by Yugo Ibuki, including UnitMux, Yoyaku article summaries, and the swinwin macOS window switcher.',
      },
    ],
  }),
  component: WorksPage,
})
