import { canonicalUrl } from '@/lib/siteSeo'
import { createFileRoute } from '@tanstack/react-router'
import HomePage from '@/pages/HomePage'

export const Route = createFileRoute('/')({
  head: () => ({
    links: [{ rel: 'canonical', href: canonicalUrl('/') }],
    meta: [
      { title: 'Yugo Ibuki | AI Application Engineer' },
      {
        name: 'description',
        content:
          'Yugo Ibuki is an AI application engineer in Japan. Explore his web projects, programming mentoring, AI training, technical skills, and articles.',
      },
    ],
  }),
  component: HomePage,
})
