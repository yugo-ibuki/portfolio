import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { handleEventRequest } from '@/features/analytics/ingest'

export const Route = createFileRoute('/api/events')({
  server: {
    handlers: { ANY: ({ request }) => handleEventRequest(request, env) },
  },
})
