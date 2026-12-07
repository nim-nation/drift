import { router, type VisitOptions } from '@inertiajs/core'
import { createEffect, createSignal, onCleanup } from 'solid-js'

export interface UsePrefetchResult {
  lastUpdatedAt: () => number | null
  isPrefetching: () => boolean
  isPrefetched: () => boolean
  flush: () => void
}

const currentPath = (): string =>
  typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/'

const pathOf = (url: string | URL): string => {
  try {
    const parsed = typeof url === 'string' ? new URL(url, 'http://localhost') : url
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return String(url)
  }
}

/**
 * Inspects the prefetch cache for one URL.
 *
 * `target` is what the link points at, not necessarily the page you are on:
 * `usePrefetch('/feed')` answers "is /feed prefetched?" while you stay on the
 * current page. When omitted it keeps the original behaviour and inspects the
 * current URL. Pass a function to make the target reactive.
 */
export default function usePrefetch(
  target?: string | (() => string),
  options: VisitOptions = {},
): UsePrefetchResult {
  const [lastUpdatedAt, setLastUpdatedAt] = createSignal<number | null>(null)
  const [isPrefetching, setIsPrefetching] = createSignal(false)
  const [isPrefetched, setIsPrefetched] = createSignal(false)

  const resolveTarget = (): string => {
    if (typeof target === 'function') return target()
    if (typeof target === 'string') return target
    return currentPath()
  }

  const sync = (href: string): void => {
    const cached = router.getCached(href, options) as { staleTimestamp?: number } | null
    setIsPrefetched(cached !== null)
    setLastUpdatedAt(cached?.staleTimestamp ?? null)
    setIsPrefetching(router.getPrefetching(href, options) !== null)
  }

  let offs: Array<() => void> = []
  onCleanup(() => {
    for (const off of offs) off()
    offs = []
  })

  createEffect(
    () => pathOf(resolveTarget()),
    (href) => {
      for (const off of offs) off()
      offs = []

      sync(href)

      offs = [
        router.on('prefetching', (event) => {
          const visit = (event as { detail: { visit: { url: URL } } }).detail.visit
          if (pathOf(visit.url) === href) setIsPrefetching(true)
        }),
        router.on('prefetched', (event) => {
          const detail = (event as { detail: { visit: { url: URL }; fetchedAt: number } }).detail
          if (pathOf(detail.visit.url) !== href) return
          setIsPrefetching(false)
          setIsPrefetched(true)
          setLastUpdatedAt(detail.fetchedAt)
        }),
      ]
    },
  )

  return {
    lastUpdatedAt,
    isPrefetching,
    isPrefetched,
    flush: () => {
      const href = pathOf(resolveTarget())
      router.flush(href, options)
      sync(href)
    },
  }
}

export { usePrefetch }
