import { router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/app'
import Head from '../../src/head'
import type { InertiaComponent } from '../../src/types'
import { createHost, makePage } from '../helpers'

const host = createHost()

afterEach(() => {
  host.cleanup()
  document.head.innerHTML = ''
  vi.restoreAllMocks()
})

describe('Head', () => {
  it('applies the title callback and manages tags', async () => {
    vi.spyOn(router, 'init').mockImplementation(() => {})

    const PageComponent: InertiaComponent = () => (
      <>
        <Head
          title="Users"
          tags={[{ tag: 'meta', props: { name: 'description', content: 'Users list' } }]}
        />
        <h1>Users</h1>
      </>
    )

    host.mount(() => (
      <App
        initialPage={makePage()}
        initialComponent={PageComponent}
        resolveComponent={async () => PageComponent}
        title={(title) => `${title} · drift`}
      />
    ))

    await flush()

    expect(document.title).toBe('Users · drift')
    expect(document.head.querySelector('meta[name="description"]')).not.toBeNull()
  })
})