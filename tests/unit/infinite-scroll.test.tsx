import { router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InfiniteScroll from '../../src/infinite-scroll'
import PageContext from '../../src/page-context'
import { createHost, makePage } from '../helpers'

const host = createHost()

afterEach(() => {
  host.cleanup()
  vi.unstubAllGlobals()
})

describe('InfiniteScroll', () => {
  it('renders children and sets up the core observers', () => {
    class FakeObserver {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver as never)
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => callback())

    const page = makePage({
      props: { errors: {}, posts: { data: [{ id: 1, title: 'one' }] } } as never,
      scrollProps: {
        posts: {
          pageName: 'page',
          currentPage: 1,
          previousPage: null,
          nextPage: 2,
          reset: false,
        },
      } as never,
    })
    router.init({
      initialPage: page,
      resolveComponent: async () => (() => null) as never,
      swapComponent: async () => undefined,
    })

    const el = host.mount(() => (
      <PageContext value={page}>
        <InfiniteScroll data="posts" as="ul">
          <li>one</li>
        </InfiniteScroll>
      </PageContext>
    ))

    flush()
    expect(el.querySelector('ul li')?.textContent).toBe('one')
    expect(el.querySelectorAll('div').length).toBeGreaterThanOrEqual(2)
  })
})