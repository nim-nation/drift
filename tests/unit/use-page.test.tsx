import { type Page } from '@inertiajs/core'
import { afterEach, describe, expect, it } from 'vitest'
import PageContext from '../../src/page-context'
import usePage from '../../src/use-page'
import { createHost, makePage } from '../helpers'

const host = createHost()
const mount = host.mount

afterEach(() => {
  host.cleanup()
})

describe('usePage', () => {
  it('reads the page from context', () => {
    const page = makePage({ url: '/dashboard' }) as Page

    function Child() {
      const current = usePage()
      return <span>{current.url}</span>
    }

    const el = mount(() => (
      <PageContext value={page}>
        <Child />
      </PageContext>
    ))

    expect(el.textContent).toBe('/dashboard')
  })

  it('throws outside the app', () => {
    function Child() {
      usePage()
      return <span />
    }

    expect(() => mount(() => <Child />)).toThrow()
  })
})
