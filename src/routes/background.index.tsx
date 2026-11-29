import { canonicalUrl } from '@/lib/siteSeo'
import { createFileRoute } from '@tanstack/react-router'
import BackgroundPage from '@/pages/BackgroundPage'

export const Route = createFileRoute('/background/')({
  head: () => ({
    links: [{ rel: 'canonical', href: canonicalUrl('/background') }],
    meta: [
      { title: 'Experience & Mentoring | Yugo Ibuki' },
      {
        name: 'description',
        content:
          'Read about Yugo Ibuki’s engineering experience, programming mentoring, AI adoption support, university workshops, and volunteer activities.',
      },
    ],
  }),
  component: BackgroundPage,
})
