import { useEffect } from 'react'
import { siteOrigin } from '@/lib/siteSeo'
import { githubProject, isPublishedPath } from './events'
import type { PageEngagement } from './events'

const MAX_VISIBLE_MS = 86_400_000
const MAX_CLICKS = 10_000

const send = (snapshot: PageEngagement): void => {
  const body = JSON.stringify(snapshot)
  try {
    if (navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) {
      return
    }
  } catch {
    // A rejected beacon can still be sent with keepalive during navigation.
  }
  try {
    void fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // Telemetry must never interrupt the page or its links.
  }
}

export const usePageEngagement = (pathname: string): void => {
  const path = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/'

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof document === 'undefined' ||
      !isPublishedPath(path) ||
      (import.meta.env.PROD && window.location.origin !== siteOrigin) ||
      (import.meta.env.DEV && !['localhost', '127.0.0.1'].includes(window.location.hostname)) ||
      typeof window.crypto?.randomUUID !== 'function' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      return
    }

    let viewId: string
    try {
      viewId = window.crypto.randomUUID()
    } catch {
      return
    }

    // Background3D's visibility listener only pauses animation; this tracks a per-view cumulative clock.
    const data: PageEngagement = {
      viewId,
      path,
      seq: 0,
      visibleMs: 0,
      scrollDepth: 0,
      githubClicks: {},
      contactClicks: 0,
    }
    let visibleMs = 0
    let visibleSince: number | null =
      document.visibilityState === 'hidden' ? null : window.performance.now()
    let hasBeenVisible = visibleSince !== null
    let isPageHidden = false
    let isReady = false
    let hasInteraction = false
    let isShortPage = false
    let initialOffset = 0
    let hasCurrentPosition = false
    let lastSnapshot: string | undefined
    let interval: number | undefined
    let frame: number

    const pause = () => {
      if (visibleSince === null) return
      visibleMs = Math.min(
        MAX_VISIBLE_MS,
        visibleMs + Math.max(0, window.performance.now() - visibleSince)
      )
      visibleSince = null
    }
    const resume = () => {
      if (visibleSince === null && !isPageHidden && document.visibilityState !== 'hidden') {
        hasBeenVisible = true
        visibleSince = window.performance.now()
      }
    }
    const measureScroll = () => {
      if (!isReady) return
      const height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
      const distance = height - window.innerHeight
      isShortPage = height > 0 && distance <= 0
      if (window.scrollY !== initialOffset) hasCurrentPosition = true
      if (distance > 0 && hasCurrentPosition) {
        data.scrollDepth = Math.max(
          data.scrollDepth,
          Math.min(100, Math.max(0, Math.round((window.scrollY / distance) * 100)))
        )
      }
    }
    const flush = (shouldMeasure = true) => {
      if (!hasBeenVisible) return
      if (shouldMeasure) measureScroll()
      pause()
      resume()
      data.visibleMs = Math.floor(visibleMs)
      if (isShortPage) data.scrollDepth = 100
      const signature = JSON.stringify({ ...data, seq: 0 })
      if (signature === lastSnapshot) return
      lastSnapshot = signature
      data.seq += 1
      send({ ...data, githubClicks: { ...data.githubClicks } })
    }
    const stopInterval = () => {
      window.clearInterval(interval)
      interval = undefined
    }
    const startInterval = () => {
      if (interval === undefined && !isPageHidden && document.visibilityState !== 'hidden') {
        interval = window.setInterval(() => {
          if (isReady && !isPageHidden && document.visibilityState !== 'hidden') flush()
        }, 60_000)
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pause()
        stopInterval()
        flush()
      } else {
        resume()
        startInterval()
      }
    }
    const onPageHide = () => {
      if (isPageHidden) return
      pause()
      isPageHidden = true
      stopInterval()
      flush()
    }
    const onPageShow = () => {
      isPageHidden = false
      resume()
      startInterval()
    }
    const onClick = (event: MouseEvent) => {
      if (isPageHidden || document.visibilityState === 'hidden') return
      const target = event.target
      const anchor = target instanceof Element ? target.closest('a') : null
      if (!anchor) return
      const href = anchor.getAttribute('href') ?? ''
      const project = githubProject(href)
      if (project) {
        data.githubClicks[project] = Math.min(MAX_CLICKS, (data.githubClicks[project] ?? 0) + 1)
      } else if (/^mailto:/i.test(href)) {
        data.contactClicks = Math.min(MAX_CLICKS, data.contactClicks + 1)
      } else {
        return
      }
      hasInteraction = true
      flush()
    }

    // Two paints let route content and scroll restoration settle before measuring.
    // A short initial layout is only committed as 100% when a snapshot is sent.
    frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        isReady = true
        initialOffset = window.scrollY
        hasCurrentPosition = initialOffset === 0
        measureScroll()
      })
    })
    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(measureScroll) : undefined
    observer?.observe(document.documentElement)
    observer?.observe(document.body)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('click', onClick)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('scroll', measureScroll, { passive: true })
    window.addEventListener('resize', measureScroll)
    startInterval()

    return () => {
      pause()
      // Read the previous page's last measured layout, not the newly committed route DOM.
      if (isReady || hasInteraction) flush(false)
      stopInterval()
      window.cancelAnimationFrame(frame)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('click', onClick)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('scroll', measureScroll)
      window.removeEventListener('resize', measureScroll)
    }
  }, [path])
}
