import { router } from '@inertiajs/core'
import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import usePrefetch, { type UsePrefetchResult } from '../../src/use-prefetch'

let dispose: (() => void) | undefined

const mount = (use: () => UsePrefetchResult): UsePrefetchResult => {
  let value!: UsePrefetchResult
  dispose = createRoot((disposeRoot) => {
    value = use()
    return disposeRoot
  })
  flush()
  return value
}

afterEach(() => {
  dispose?.()
  dispose = undefined
  vi.restoreAllMocks()
  window.history.replaceState({}, '', '/')
})

describe('usePrefetch', () => {
  it('inspects the given target instead of the current page', () => {
    const getCached = vi.spyOn(router, 'getCached').mockImplementation((href) => {
      return String(href) === '/feed' ? ({ staleTimestamp: 111 } as never) : null
    })
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)

    const prefetch = mount(() => usePrefetch('/feed'))

    expect(getCached).toHaveBeenCalledWith('/feed', {})
    expect(prefetch.isPrefetched()).toBe(true)
    expect(prefetch.lastUpdatedAt()).toBe(111)
  })

  it('falls back to the current URL when the target is omitted', () => {
    window.history.replaceState({}, '', '/labs?tab=forms')
    const getCached = vi.spyOn(router, 'getCached').mockReturnValue(null)
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)

    mount(() => usePrefetch())

    expect(getCached).toHaveBeenCalledWith('/labs?tab=forms', {})
  })

  it('ignores prefetch events for other URLs and reports the target one', () => {
    vi.spyOn(router, 'getCached').mockReturnValue(null)
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)
    const handlers = new Map<string, (event: unknown) => void>()
    vi.spyOn(router, 'on').mockImplementation((type, callback) => {
      handlers.set(type, callback as unknown as (event: unknown) => void)
      return () => {}
    })

    const prefetch = mount(() => usePrefetch('/feed'))
    expect(prefetch.isPrefetched()).toBe(false)

    handlers.get('prefetched')?.({ detail: { visit: { url: new URL('http://localhost/users') }, fetchedAt: 1 } })
    expect(prefetch.isPrefetched()).toBe(false)

    handlers.get('prefetched')?.({ detail: { visit: { url: new URL('http://localhost/feed') }, fetchedAt: 222 } })
    flush()
    expect(prefetch.isPrefetched()).toBe(true)
    expect(prefetch.lastUpdatedAt()).toBe(222)
  })

  it('follows a reactive target', () => {
    const getCached = vi.spyOn(router, 'getCached').mockReturnValue(null)
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)
    const [href, setHref] = createSignal('/feed')

    mount(() => usePrefetch(() => href()))
    expect(getCached).toHaveBeenLastCalledWith('/feed', {})

    setHref('/users')
    flush()
    expect(getCached).toHaveBeenLastCalledWith('/users', {})
  })

  it('flushes only the target', () => {
    vi.spyOn(router, 'getCached').mockReturnValue(null)
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)
    const flushSpy = vi.spyOn(router, 'flush').mockImplementation(() => {})

    const prefetch = mount(() => usePrefetch('/feed', { preserveScroll: true }))
    prefetch.flush()

    expect(flushSpy).toHaveBeenCalledWith('/feed', { preserveScroll: true })
  })
})
