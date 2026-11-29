import { createFileRoute } from '@tanstack/react-router'
import SwinwinPage from '@/pages/SwinwinPage'
import { canonicalUrl } from '@/lib/siteSeo'

export const Route = createFileRoute('/works_/swinwin')({
  head: () => ({
    meta: [
      { title: 'swinwin macOS Window Switcher | Yugo Ibuki' },
      {
        name: 'description',
        content:
          'swinwin is a macOS window switcher by Yugo Ibuki. Learn how to select windows across desktops and displays with keyboard shortcuts, and explore its Swift source.',
      },
    ],
    links: [{ rel: 'canonical', href: canonicalUrl('/works/swinwin') }],
  }),
  component: SwinwinPage,
})
