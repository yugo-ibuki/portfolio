import { canonicalUrl } from '@/lib/siteSeo'
import { getSideWorkHref } from '@/content/background'
import { createFileRoute } from '@tanstack/react-router'
import BackgroundDetailPage from '@/pages/BackgroundDetailPage'
import { getBackgroundDetail } from '@/lib/getBackgroundDetail'

export const Route = createFileRoute('/background/$name')({
  loader: ({ params }) => getBackgroundDetail(params.name),
  head: ({ loaderData }) => ({
    links: loaderData
      ? [{ rel: 'canonical', href: canonicalUrl(getSideWorkHref(loaderData)) }]
      : [],
    meta: loaderData
      ? [
          { title: `${loaderData.title} | Experience | Yugo Ibuki` },
          {
            name: 'description',
            content: loaderData.summary ?? loaderData.description[0],
          },
        ]
      : [],
  }),
  component: DetailRoute,
})

function DetailRoute() {
  return <BackgroundDetailPage data={Route.useLoaderData()} />
}
