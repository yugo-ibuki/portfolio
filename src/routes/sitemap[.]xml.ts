import { createFileRoute } from '@tanstack/react-router'
import { canonicalUrl, publishedPagePaths } from '@/lib/siteSeo'

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () => {
        const urls = publishedPagePaths
          .map((pathname) => `<url><loc>${canonicalUrl(pathname)}</loc></url>`)
          .join('')
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
        )
      },
    },
  },
})
