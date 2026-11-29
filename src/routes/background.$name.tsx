import { createFileRoute } from '@tanstack/react-router'
import BackgroundDetailPage from '@/pages/BackgroundDetailPage'
import { getBackgroundDetail } from '@/lib/getBackgroundDetail'

export const Route = createFileRoute('/background/$name')({
  loader: ({ params }) => getBackgroundDetail(params.name),
  head: ({ loaderData }) => ({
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
