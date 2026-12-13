import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { act, createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { usePageEngagement } from './usePageEngagement'
import type { PageEngagement } from './events'

let root: Root
let host: HTMLDivElement
let clock = 0
let scrollY = 0
let height = 1500
let viewport = 500
let visibility = 'visible'
let frameId = 0
let intervalId = 0
const frames = new Map<number, FrameRequestCallback>()
const intervals = new Map<number, () => void>()
const bodies: Blob[] = []
let fallbackBody: () => string
const restoreProperties: (() => void)[] = []
let isBeaconAccepted = true

const property = (target: object, key: string, descriptor: PropertyDescriptor) => {
  const previous = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, ...descriptor })
  restoreProperties.push(() => {
    if (previous) Object.defineProperty(target, key, previous)
    else Reflect.deleteProperty(target, key)
  })
}

const Harness = ({ path }: { path: string }) => {
  usePageEngagement(path)
  return null
}

const render = async (path = '/', isStrict = false) => {
  await act(async () => {
    const component = createElement(Harness, { path })
    root.render(isStrict ? createElement(StrictMode, null, component) : component)
  })
}

const paint = () => {
  for (let count = 0; count < 2; count += 1) {
    const callbacks = [...frames.values()]
    frames.clear()
    for (const callback of callbacks) callback(clock)
  }
}

const snapshots = async (): Promise<PageEngagement[]> =>
  Promise.all(bodies.map(async (body) => JSON.parse(await body.text()) as PageEngagement))

const setVisibility = (value: string) => {
  visibility = value
  document.dispatchEvent(new Event('visibilitychange'))
}

const click = (href: string) => {
  const anchor = document.createElement('a')
  anchor.setAttribute('href', href)
  const child = document.createElement('span')
  anchor.appendChild(child)
  document.body.appendChild(anchor)
  const event = new MouseEvent('click', { bubbles: true, cancelable: true })
  child.dispatchEvent(event)
  anchor.remove()
  return event
}

beforeEach(() => {
  clock = 0
  scrollY = 0
  height = 1500
  viewport = 500
  visibility = 'visible'
  isBeaconAccepted = true
  frames.clear()
  intervals.clear()
  bodies.length = 0
  property(window, 'scrollY', { get: () => scrollY })
  property(window, 'innerHeight', { get: () => viewport })
  property(document.documentElement, 'scrollHeight', { get: () => height })
  property(document.body, 'scrollHeight', { get: () => height })
  property(document, 'visibilityState', { get: () => visibility })
  property(navigator, 'sendBeacon', {
    value: mock((_url: string, body: Blob) => {
      if (isBeaconAccepted) bodies.push(body)
      return isBeaconAccepted
    }),
  })
  spyOn(window.performance, 'now').mockImplementation(() => clock)
  spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id)
  })
  property(window, 'setInterval', {
    value: (callback: () => void, delay: number) => {
      expect(delay).toBe(60_000)
      intervals.set(++intervalId, callback)
      return intervalId
    },
  })
  spyOn(window, 'clearInterval').mockImplementation((id) => {
    intervals.delete(Number(id))
  })
  const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
  fallbackBody = () => String(fetchSpy.mock.calls[0][1]?.body)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  mock.restore()
  for (const restore of restoreProperties.splice(0).reverse()) restore()
})

describe('page engagement lifecycle', () => {
  test('sends no Strict Mode trial snapshot and flushes once on final unmount', async () => {
    await render('/', true)
    expect(bodies).toHaveLength(0)
    paint()
    clock = 120
    await act(async () => root.unmount())
    const [snapshot] = await snapshots()
    expect(snapshot.visibleMs).toBe(120)
    expect(snapshot.seq).toBe(1)
    expect(snapshot.viewId).toMatch(
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/
    )
    expect(bodies).toHaveLength(1)
    expect(frames.size).toBe(0)
    expect(intervals.size).toBe(0)
  })

  test('excludes hidden time and resumes the same cumulative view', async () => {
    await render()
    paint()
    clock = 125
    setVisibility('hidden')
    clock = 10_125
    setVisibility('visible')
    clock = 10_200
    setVisibility('hidden')
    const [first, second] = await snapshots()
    expect(first.visibleMs).toBe(125)
    expect(second.visibleMs).toBe(200)
    expect(second.seq).toBe(2)
    expect(second.viewId).toBe(first.viewId)
  })

  test('does not count a background tab that was never shown', async () => {
    visibility = 'hidden'
    await render()
    paint()
    window.dispatchEvent(new Event('pagehide'))
    await act(async () => root.unmount())
    expect(bodies).toHaveLength(0)
  })

  test('starts hidden without counting time until the page becomes visible', async () => {
    visibility = 'hidden'
    await render()
    paint()
    expect(intervals.size).toBe(0)
    clock = 5000
    setVisibility('visible')
    clock = 5250
    setVisibility('hidden')
    expect((await snapshots())[0].visibleMs).toBe(250)
  })

  test('deduplicates pagehide and visibility events and resumes after bfcache', async () => {
    await render()
    paint()
    clock = 100
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))
    setVisibility('hidden')
    expect(bodies).toHaveLength(1)
    clock = 10_000
    setVisibility('visible')
    clock = 10_020
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('pageshow'))
    clock = 10_120
    setVisibility('hidden')
    const [first, second] = await snapshots()
    expect(second.visibleMs).toBe(200)
    expect(second.viewId).toBe(first.viewId)
    expect(second.seq).toBe(2)
  })

  test('creates a fresh SPA view and ignores inherited scroll and the next route layout', async () => {
    height = 2000
    await render()
    paint()
    scrollY = 375
    window.dispatchEvent(new Event('scroll'))
    clock = 50
    height = 600
    await render('/works/trev/')
    expect((await snapshots())[0]).toMatchObject({ path: '/', scrollDepth: 25, visibleMs: 50 })
    paint()
    clock = 100
    setVisibility('hidden')
    const [first, second] = await snapshots()
    expect(second).toMatchObject({ path: '/works/trev', seq: 1, visibleMs: 50, scrollDepth: 0 })
    expect(second.viewId).not.toBe(first.viewId)
  })

  test('runs periodic snapshots only while visible', async () => {
    await render()
    paint()
    const tick = [...intervals.values()][0]
    clock = 60_000
    tick()
    expect((await snapshots())[0].visibleMs).toBe(60_000)
    clock = 61_000
    setVisibility('hidden')
    expect(intervals.size).toBe(0)
    clock = 121_000
    tick()
    expect(bodies).toHaveLength(2)
    clock = 122_000
    setVisibility('visible')
    clock = 183_000
    for (const callback of intervals.values()) callback()
    expect((await snapshots()).at(-1)?.visibleMs).toBe(122_000)
  })

  test('caps time and excludes invalid or private paths', async () => {
    await render('/not-a-published-page?private=value#secret')
    paint()
    setVisibility('hidden')
    expect(bodies).toHaveLength(0)
    visibility = 'visible'
    await render('/?private=value#secret')
    paint()
    clock = 100_000_000
    setVisibility('hidden')
    expect((await snapshots())[0]).toMatchObject({ path: '/', visibleMs: 86_400_000 })
    expect(JSON.stringify(await snapshots())).not.toContain('private')
  })

  test('cleans up listeners, frames and intervals', async () => {
    await render()
    paint()
    clock = 5
    await act(async () => root.unmount())
    const count = bodies.length
    click('mailto:private@example.com')
    setVisibility('hidden')
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pageshow'))
    expect(bodies).toHaveLength(count)
    expect(frames.size).toBe(0)
    expect(intervals.size).toBe(0)
  })

  test('does not fail when UUID support is unavailable', async () => {
    property(window.crypto, 'randomUUID', { value: undefined })
    await render()
    paint()
    setVisibility('hidden')
    expect(bodies).toHaveLength(0)
    expect(intervals.size).toBe(0)
  })
})

describe('scroll depth and approved link clicks', () => {
  test('keeps the maximum scroll percentage through scrolling and resizing', async () => {
    await render()
    paint()
    scrollY = 500
    window.dispatchEvent(new Event('scroll'))
    scrollY = 100
    window.dispatchEvent(new Event('scroll'))
    height = 2500
    viewport = 500
    window.dispatchEvent(new Event('resize'))
    setVisibility('hidden')
    expect((await snapshots())[0].scrollDepth).toBe(50)
  })

  test('reports a page that fits in one screen as 100%', async () => {
    height = 500
    await render()
    paint()
    setVisibility('hidden')
    expect((await snapshots())[0].scrollDepth).toBe(100)
  })

  test('does not preserve 100% from a short layout before the page has rendered', async () => {
    height = 100
    await render()
    paint()
    height = 1500
    window.dispatchEvent(new Event('resize'))
    setVisibility('hidden')
    expect((await snapshots())[0].scrollDepth).toBe(0)
  })

  test('counts nested anchor clicks with only approved names and no email or full URLs', async () => {
    await render()
    paint()
    const event = click('https://github.com/yugo-ibuki/trev/issues?private=value#secret')
    click('https://github.com/yugo-ibuki/trev')
    click('https://github.com/yugo-ibuki')
    click('mailto:private@example.com?subject=private')
    click('https://github.com/other/private')
    click('https://github.com.example.com/yugo-ibuki/trev')
    click('https://github.com/yugo-ibuki/trev-other')
    click('/works/trev')
    click('https://github.com/yugo-ibuki/unknown-repository')
    const all = await snapshots()
    expect(event.defaultPrevented).toBe(false)
    expect(all).toHaveLength(4)
    expect(all.at(-1)).toMatchObject({
      githubClicks: { trev: 2, profile: 1 },
      contactClicks: 1,
      seq: 4,
    })
    const json = JSON.stringify(all)
    expect(json).not.toContain('private')
    expect(json).not.toContain('github.com')
    expect(json).not.toContain('mailto')
    expect(bodies[0].type).toBe('application/json')
  })

  test('falls back to keepalive JSON when a beacon is rejected', async () => {
    isBeaconAccepted = false
    await render()
    paint()
    clock = 30
    click('mailto:private@example.com')
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: expect.any(String),
    })
    expect(JSON.parse(fallbackBody())).toMatchObject({
      contactClicks: 1,
      visibleMs: 30,
      seq: 1,
    })
  })

  test('swallows both beacon exceptions and failed fallback requests', async () => {
    property(navigator, 'sendBeacon', {
      value: () => {
        throw new Error('beacon unavailable')
      },
    })
    spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
    await render()
    paint()
    expect(() => click('mailto:private@example.com')).not.toThrow()
    await Promise.resolve()
    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
  })
})
