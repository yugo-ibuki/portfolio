import { z } from 'zod'
import { todayJst } from '../../../analytics/src/dates'
import { siteOrigin } from '@/lib/siteSeo'
import { githubProjects, isPublishedPath, type PageEngagement } from './events'

const MAX_BODY_BYTES = 4096
const schema = z.strictObject({
  viewId: z.uuidv4(),
  path: z.string().refine((path) => !/[?#]/.test(path) && isPublishedPath(path)),
  seq: z.number().int().min(1),
  visibleMs: z.number().int().min(0).max(86_400_000),
  scrollDepth: z.number().int().min(0).max(100),
  githubClicks: z
    .unknown()
    // Zod records discard __proto__, so reject unknown keys before parsing.
    .refine(
      (clicks) =>
        clicks !== null &&
        typeof clicks === 'object' &&
        !Array.isArray(clicks) &&
        Object.keys(clicks).every((project) => githubProjects.includes(project))
    )
    .pipe(z.record(z.string(), z.number().int().min(1).max(10_000))),
  contactClicks: z.number().int().min(0).max(10_000),
})

type Environment = { ANALYTICS_DB?: Pick<D1Database, 'prepare'> }
const reply = (status: number): Response =>
  new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

// The contribution handler reads and caches public GitHub data. This endpoint
// only accepts allowlisted snapshots and must never expose stored events.
export const handleEventRequest = async (
  request: Request,
  env: Environment,
  now = new Date(),
  isDevelopment = import.meta.env.DEV === true
): Promise<Response> => {
  if (request.method !== 'POST') {
    const response = reply(405)
    response.headers.set('Allow', 'POST')
    return response
  }
  const url = new URL(request.url)
  const origin = request.headers.get('Origin')
  const isDevelopmentOrigin =
    isDevelopment && ['http://127.0.0.1:3000', 'http://localhost:3000'].includes(url.origin)
  if (origin !== url.origin || (origin !== siteOrigin && !isDevelopmentOrigin)) return reply(403)
  if (url.search) return reply(400)
  if (
    request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  ) {
    return reply(415)
  }
  if (!request.body) return reply(400)

  let event: PageEngagement
  try {
    const reader = request.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const { done: isDone, value } = await reader.read()
      if (isDone) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) {
        await reader.cancel()
        return reply(413)
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    const parsed = schema.safeParse(
      JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    )
    if (!parsed.success) return reply(400)
    event = parsed.data
  } catch {
    return reply(400)
  }

  if (!env.ANALYTICS_DB) return reply(503)
  try {
    const result = await env.ANALYTICS_DB.prepare(
      `
      INSERT INTO page_engagement
        (view_id, date, path, seq, visible_ms, scroll_depth, github_clicks, contact_clicks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(view_id) DO UPDATE SET
        seq = excluded.seq,
        visible_ms = excluded.visible_ms,
        scroll_depth = excluded.scroll_depth,
        github_clicks = excluded.github_clicks,
        contact_clicks = excluded.contact_clicks
      WHERE page_engagement.path = excluded.path AND page_engagement.seq < excluded.seq
    `
    )
      .bind(
        event.viewId,
        todayJst(now),
        event.path,
        event.seq,
        event.visibleMs,
        event.scrollDepth,
        JSON.stringify(event.githubClicks),
        event.contactClicks
      )
      .run()
    if (!result.success) return reply(503)
    return reply(204)
  } catch {
    return reply(503)
  }
}
