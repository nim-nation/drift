import { type PageHandler, router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/app'
import { layoutPropsSnapshot, resetLayoutProps, setLayoutProps } from '../../src/layout-props'
import type { InertiaComponent } from '../../src/types'
import { createHost, makePage } from '../helpers'

const host = createHost()
const mount = host.mount

afterEach(() => {
  host.cleanup()
  resetLayoutProps()
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renders the initial page and swaps the component through router.init', async () => {
    let swap: PageHandler | undefined
    vi.spyOn(router, 'init').mockImplementation((params) => {
      swap = params.swapComponent
    })

    const Home: InertiaComponent = () => <h1>Home page</h1>
    const About: InertiaComponent = () => <h1>About page</h1>

    const el = mount(() => (
      <App initialPage={makePage()} initialComponent={Home} resolveComponent={async () => Home} />
    ))

    expect(el.textContent).toContain('Home page')

    await swap!({
      component: About,
      page: makePage({ component: 'About' }),
      preserveState: false,
      initialRender: false,
    })

    expect(el.textContent).toContain('About page')
  })

  it('updates props without re-running the page component', async () => {
    let swap: PageHandler | undefined
    vi.spyOn(router, 'init').mockImplementation((params) => {
      swap = params.swapComponent
    })

    let runs = 0
    const Counter: InertiaComponent = (props: { count: number }) => {
      runs++
      return <span>{props.count}</span>
    }

    const el = mount(() => (
      <App
        initialPage={makePage({ props: { errors: {}, count: 1 } as never })}
        initialComponent={Counter}
        resolveComponent={async () => Counter}
      />
    ))

    expect(el.textContent).toBe('1')
    expect(runs).toBe(1)

    await swap!({
      component: Counter,
      page: makePage({ props: { errors: {}, count: 2 } as never }),
      preserveState: true,
      initialRender: false,
    })

    expect(el.textContent).toBe('2')
    expect(runs).toBe(1)
  })

  it('remounts the page on a non-preserving visit and keeps it on a preserving one', async () => {
    let swap: PageHandler | undefined
    vi.spyOn(router, 'init').mockImplementation((params) => {
      swap = params.swapComponent
    })

    let mounts = 0
    const Page: InertiaComponent = () => {
      mounts++
      return <span>page</span>
    }

    mount(() => <App initialPage={makePage()} initialComponent={Page} resolveComponent={async () => Page} />)
    expect(mounts).toBe(1)

    await swap!({ component: Page, page: makePage(), preserveState: true, initialRender: false })
    expect(mounts).toBe(1)

    await swap!({ component: Page, page: makePage(), preserveState: false, initialRender: false })
    expect(mounts).toBe(2)
  })

  it('applies layout definitions and named layout props', async () => {
    vi.spyOn(router, 'init').mockImplementation(() => {})

    const Layout: InertiaComponent = (props) => (
      <section data-title={props.title as string}>{props.children}</section>
    )
    const PageComponent: InertiaComponent = () => <span>page</span>
    PageComponent.layout = { app: { component: Layout, props: { title: 'base' } } }
    setLayoutProps('app', { title: 'named' })

    const el = mount(() => (
      <App
        initialPage={makePage()}
        initialComponent={PageComponent}
        resolveComponent={async () => PageComponent}
      />
    ))

    expect(el.querySelector('section')!.getAttribute('data-title')).toBe('named')
    setLayoutProps('app', { title: 'next' })
    flush()
    expect(layoutPropsSnapshot().named.app?.title).toBe('next')
    expect(el.querySelector('section')!.getAttribute('data-title')).toBe('next')
  })

  it('persists layouts by identity across visits', async () => {
    let swap: PageHandler | undefined
    vi.spyOn(router, 'init').mockImplementation((params) => {
      swap = params.swapComponent
    })

    let layoutMounts = 0
    const Layout: InertiaComponent = (props) => {
      layoutMounts++
      return <section>{props.children}</section>
    }
    const PageA: InertiaComponent = () => <span>A</span>
    PageA.layout = Layout
    const PageB: InertiaComponent = () => <span>B</span>
    PageB.layout = Layout

    const el = mount(() => (
      <App initialPage={makePage()} initialComponent={PageA} resolveComponent={async () => PageA} />
    ))
    expect(el.textContent).toContain('A')
    expect(layoutMounts).toBe(1)

    await swap!({ component: PageB, page: makePage(), preserveState: false, initialRender: false })
    expect(el.textContent).toContain('B')
    expect(layoutMounts).toBe(1)
  })
})
