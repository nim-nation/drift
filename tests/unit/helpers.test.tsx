import { router } from '@inertiajs/core'
import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Deferred from '../../src/deferred'
import PageContext from '../../src/page-context'
import usePoll from '../../src/use-poll'
import usePrefetch from '../../src/use-prefetch'
import useProp from '../../src/use-prop'
import useRemember from '../../src/use-remember'
import WhenVisible from '../../src/when-visible'
import { createHost, makePage } from '../helpers'

const host = createHost()

afterEach(() => {
  host.cleanup()
  vi.restoreAllMocks()
})

describe('useRemember', () => {
  it('restores and persists a value', () => {
    vi.spyOn(router, 'restore').mockReturnValue({ tab: 'restored' } as never)
    const remember = vi.spyOn(router, 'remember').mockImplementation(() => {})

    let state!: ReturnType<typeof useRemember<{ tab: string }>>[0]
    let setState!: ReturnType<typeof useRemember<{ tab: string }>>[1]
    const dispose = createRoot((disposeRoot) => {
      ;[state, setState] = useRemember({ tab: 'inbox' }, 'key')
      return disposeRoot
    })

    expect(state().tab).toBe('restored')
    setState({ tab: 'archive' })
    flush()
    expect(remember).toHaveBeenCalledWith({ tab: 'archive' }, 'key')
    dispose()
  })
})

describe('usePoll', () => {
  it('starts and stops the core poll', () => {
    const stop = vi.fn()
    const start = vi.fn()
    const destroy = vi.fn()
    const poll = vi.spyOn(router, 'poll').mockReturnValue({ stop, start, destroy })

    let result!: ReturnType<typeof usePoll>
    const dispose = createRoot((disposeRoot) => {
      result = usePoll(1000)
      return disposeRoot
    })

    flush()
    expect(poll).toHaveBeenCalledOnce()
    expect(result.polling()).toBe(true)

    result.stop()
    flush()
    expect(stop).toHaveBeenCalledOnce()
    expect(result.polling()).toBe(false)

    result.start()
    flush()
    expect(start).toHaveBeenCalledOnce()
    dispose()
  })
})

describe('usePrefetch', () => {
  it('reads the cache and flushes it', () => {
    vi.spyOn(router, 'getCached').mockReturnValue({ staleTimestamp: 123 } as never)
    vi.spyOn(router, 'getPrefetching').mockReturnValue(null)
    const flushCache = vi.spyOn(router, 'flush').mockImplementation(() => {})

    let result!: ReturnType<typeof usePrefetch>
    const dispose = createRoot((disposeRoot) => {
      result = usePrefetch()
      return disposeRoot
    })

    flush()
    expect(result.isPrefetched()).toBe(true)
    expect(result.lastUpdatedAt()).toBe(123)

    result.flush()
    expect(flushCache).toHaveBeenCalledOnce()
    dispose()
  })
})

describe('useProp', () => {
  it('reads a dotted prop and its loaded state', () => {
    function Child() {
      const prop = useProp<{ name: string }>('user')
      return (
        <span>
          {prop.value?.name}:{String(prop.loaded)}
        </span>
      )
    }

    const el = host.mount(() => (
      <PageContext value={makePage({ props: { errors: {}, user: { name: 'Ada' } } as never })}>
        <Child />
      </PageContext>
    ))

    expect(el.textContent).toBe('Ada:true')
  })
})

describe('Deferred', () => {
  it('renders the fallback until the prop exists', () => {
    const el = host.mount(() => (
      <PageContext value={makePage({ props: { errors: {} } as never })}>
        <Deferred data="stats" fallback={<span>waiting</span>}>
          <span>loaded</span>
        </Deferred>
      </PageContext>
    ))

    expect(el.textContent).toBe('waiting')
  })

  it('renders a function child with the reloading slot', () => {
    const el = host.mount(() => (
      <PageContext value={makePage({ props: { errors: {}, stats: 2 } as never })}>
        <Deferred data="stats" fallback={<span>waiting</span>}>
          {(slot) => <span>loaded:{String(slot.reloading)}</span>}
        </Deferred>
      </PageContext>
    ))

    expect(el.textContent).toBe('loaded:false')
  })

  it('renders children when the prop is present', () => {
    const el = host.mount(() => (
      <PageContext value={makePage({ props: { errors: {}, stats: 2 } as never })}>
        <Deferred data="stats" fallback={<span>waiting</span>}>
          <span>loaded</span>
        </Deferred>
      </PageContext>
    ))

    expect(el.textContent).toBe('loaded')
  })
})

describe('WhenVisible', () => {
  it('reloads the data when the sentinel intersects', () => {
    class FakeObserver {
      static instances: FakeObserver[] = []
      callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
        FakeObserver.instances.push(this)
      }
      observe() {}
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return []
      }
    }

    vi.stubGlobal('IntersectionObserver', FakeObserver as never)
    const reload = vi.spyOn(router, 'reload').mockImplementation(() => {})

    host.mount(() => (
      <PageContext value={makePage({ props: { errors: {} } as never })}>
        <WhenVisible data="stats" fallback={<span>waiting</span>}>
          <span>loaded</span>
        </WhenVisible>
      </PageContext>
    ))

    flush()
    expect(FakeObserver.instances.length).toBeGreaterThan(0)
    FakeObserver.instances[0].callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )

    expect(reload).toHaveBeenCalledOnce()
    expect(reload.mock.calls[0][0]).toMatchObject({ only: ['stats'] })

    vi.unstubAllGlobals()
  })
})