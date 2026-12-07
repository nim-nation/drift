import { router } from '@inertiajs/core'
import { createStore, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WhenVisible from '../../src/when-visible'
import PageContext from '../../src/page-context'
import { createHost, makePage } from '../helpers'

const host = createHost()
let intersect: (() => void) | undefined
let disconnects = 0

const installObserver = () => {
  intersect = undefined
  disconnects = 0
  class FakeObserver {
    callback: IntersectionObserverCallback
    root = null
    rootMargin = ''
    thresholds = []

    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback
    }

    observe() {
      intersect = () => this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as never)
    }

    disconnect() {
      disconnects += 1
    }

    unobserve() {}

    takeRecords() {
      return []
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver)
}

afterEach(() => {
  host.cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('WhenVisible', () => {
  it('reloads only the named props when the sentinel intersects', () => {
    installObserver()
    const reload = vi.spyOn(router, 'reload').mockImplementation((() => {}) as never)
    const page = makePage({ props: { errors: {} } as never })

    const el = host.mount(() => (
      <PageContext value={page}>
        <WhenVisible data="lazy" fallback={<p>Scroll to load</p>}>
          <p>loaded</p>
        </WhenVisible>
      </PageContext>
    ))
    flush()

    expect(el.textContent).toContain('Scroll to load')
    intersect?.()

    expect(reload).toHaveBeenCalledOnce()
    expect(reload.mock.calls[0][0]).toMatchObject({ only: ['lazy'], preserveErrors: true })
  })

  it('does not reload when the prop is already there', () => {
    installObserver()
    const reload = vi.spyOn(router, 'reload').mockImplementation((() => {}) as never)
    const page = makePage({ props: { errors: {}, lazy: 'ready' } as never })

    const el = host.mount(() => (
      <PageContext value={page}>
        <WhenVisible data="lazy" fallback={<p>Scroll to load</p>}>
          <p>{page.props.lazy as string}</p>
        </WhenVisible>
      </PageContext>
    ))
    flush()

    expect(el.textContent).toContain('ready')
    intersect?.()
    expect(reload).not.toHaveBeenCalled()
  })

  it('tracks the prop when a later page brings it and drops the observer', () => {
    installObserver()
    const [page, setPage] = createStore(makePage({ props: { errors: {} } as never }))

    const el = host.mount(() => (
      <PageContext value={page}>
        <WhenVisible data="lazy" fallback={<p>Scroll to load</p>}>
          <p>{page.props.lazy as string}</p>
        </WhenVisible>
      </PageContext>
    ))
    flush()
    expect(el.textContent).toContain('Scroll to load')

    setPage((draft) => {
      draft.props.lazy = 'ready'
    })
    flush()

    expect(el.textContent).toContain('ready')
    expect(disconnects).toBeGreaterThan(0)
  })
})
