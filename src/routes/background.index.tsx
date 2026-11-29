import { createFileRoute } from '@tanstack/react-router'
import BackgroundPage from '@/pages/BackgroundPage'

export const Route = createFileRoute('/background/')({
  head: () => ({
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
