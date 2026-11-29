import { createFileRoute } from '@tanstack/react-router'
import { canonicalUrl } from '@/lib/siteSeo'

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(`Sitemap: ${canonicalUrl('/sitemap.xml')}\n`, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }),
    },
  },
})
