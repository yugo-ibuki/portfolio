import { createFileRoute } from '@tanstack/react-router'
import ArticlesPage from '@/pages/ArticlesPage'

export const Route = createFileRoute('/articles')({
  head: () => ({
    meta: [
      { title: 'Writing & Talks | Yugo Ibuki' },
      {
        name: 'description',
        content:
          'Explore Yugo Ibuki’s technical articles, talks, and publication contributions on web development, AI, and engineering.',
      },
    ],
  }),
  component: ArticlesPage,
})
