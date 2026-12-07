import { router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Deferred from '../../src/deferred'
import PageContext from '../../src/page-context'
import { createHost, makePage } from '../helpers'

const host = createHost()

afterEach(() => {
  host.cleanup()
  vi.restoreAllMocks()
})

describe('Deferred', () => {
  it('shows the fallback until the prop exists', () => {
    const page = makePage({ props: { errors: {}, message: 'hi' } as never })

    const el = host.mount(() => (
      <PageContext value={page}>
        <Deferred data="stats" fallback={<p>Loading stats</p>}>
          <p>score</p>
        </Deferred>
      </PageContext>
    ))
    flush()

    expect(el.textContent).toContain('Loading stats')
    expect(el.textContent).not.toContain('score')
  })

  it('renders the slot when the prop is present', () => {
    const page = makePage({ props: { errors: {}, stats: { score: 42 } } as never })

    const el = host.mount(() => (
      <PageContext value={page}>
        <Deferred data="stats" fallback={<p>Loading stats</p>}>
          <p>Score: 42</p>
        </Deferred>
      </PageContext>
    ))
    flush()

    expect(el.textContent).toContain('Score: 42')
    expect(el.textContent).not.toContain('Loading stats')
  })

  it('tracks the partial reload that refreshes its props', () => {
    const listeners = new Map<string, (event: unknown) => void>()
    vi.spyOn(router, 'on').mockImplementation((type, callback) => {
      listeners.set(type, callback as unknown as (event: unknown) => void)
      return () => {}
    })
    const page = makePage({ props: { errors: {}, stats: { score: 1 } } as never })

    const el = host.mount(() => (
      <PageContext value={page}>
        <Deferred data="stats" fallback={<p>Loading</p>}>
          {(slot) => <p>reloading={String(slot.reloading)}</p>}
        </Deferred>
      </PageContext>
    ))
    flush()
    expect(el.textContent).toContain('reloading=false')

    const visit = {
      preserveState: true,
      url: new URL(window.location.href),
      only: ['stats'],
      except: [],
      reset: [],
    }
    listeners.get('start')?.({ detail: { visit } })
    flush()
    expect(el.textContent).toContain('reloading=true')

    listeners.get('finish')?.({ detail: { visit } })
    flush()
    expect(el.textContent).toContain('reloading=false')
  })

  it('unsubscribes its router listeners on unmount', () => {
    const offStart = vi.fn()
    const offFinish = vi.fn()
    vi.spyOn(router, 'on').mockImplementation((type) => (type === 'start' ? offStart : offFinish))

    const page = makePage({ props: { errors: {} } as never })
    host.mount(() => (
      <PageContext value={page}>
        <Deferred data="stats" fallback={<p>Loading</p>}>
          <p>score</p>
        </Deferred>
      </PageContext>
    ))
    flush()

    expect(offStart).not.toHaveBeenCalled()
    host.cleanup()
    expect(offStart).toHaveBeenCalledOnce()
    expect(offFinish).toHaveBeenCalledOnce()
  })
})
