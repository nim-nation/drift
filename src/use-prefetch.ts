import { router, type VisitOptions } from '@inertiajs/core'
import { createEffect, createSignal, onCleanup } from 'solid-js'

export interface UsePrefetchResult {
  lastUpdatedAt: () => number | null
  isPrefetching: () => boolean
  isPrefetched: () => boolean
  flush: () => void
}

/**
 * Inspects the prefetch cache for the current URL. When the page is
 * prefetched, `isPrefetched` becomes true and `lastUpdatedAt` records when
 * the response arrived.
 */
export default function usePrefetch(options: VisitOptions = {}): UsePrefetchResult {
  const [lastUpdatedAt, setLastUpdatedAt] = createSignal<number | null>(null)
  const [isPrefetching, setIsPrefetching] = createSignal(false)
  const [isPrefetched, setIsPrefetched] = createSignal(false)

  let offPrefetching: (() => void) | undefined
  let offPrefetched: (() => void) | undefined
  onCleanup(() => {
    offPrefetching?.()
    offPrefetched?.()
  })

  createEffect(() => undefined, () => {
    const href = window.location.pathname
    const cached = router.getCached(href, options) as { staleTimestamp?: number } | null
    setIsPrefetched(cached !== null)
    setLastUpdatedAt(cached?.staleTimestamp ?? null)
    setIsPrefetching(router.getPrefetching(href, options) !== null)

    offPrefetching = router.on('prefetching', (event) => {
      const visit = (event as { detail: { visit: { url: URL } } }).detail.visit
      if (visit.url.pathname === window.location.pathname) setIsPrefetching(true)
    })

    offPrefetched = router.on('prefetched', (event) => {
      const detail = (event as { detail: { visit: { url: URL }; fetchedAt: number } }).detail
      if (detail.visit.url.pathname === window.location.pathname) {
        setIsPrefetching(false)
        setIsPrefetched(true)
        setLastUpdatedAt(detail.fetchedAt)
      }
    })

  })

  return {
    lastUpdatedAt,
    isPrefetching,
    isPrefetched,
    flush: () => router.flush(window.location.pathname, options),
  }
}

export { usePrefetch }