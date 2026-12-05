import { router } from '@inertiajs/core'
import { render } from '@solidjs/web'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Link from '../../src/link'

let dispose: (() => void) | undefined
let container: HTMLDivElement

function mount(ui: () => unknown) {
  container = document.createElement('div')
  document.body.appendChild(container)
  dispose = render(ui as never, container)
  return container
}

afterEach(() => {
  dispose?.()
  container?.remove()
  vi.restoreAllMocks()
})

describe('Link', () => {
  it('intercepts clicks and visits the href', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {})
    const el = mount(() => <Link href="/users">Users</Link>)

    const anchor = el.querySelector('a')!
    expect(anchor.getAttribute('href')).toBe('/users')
    anchor.click()

    expect(visit).toHaveBeenCalledOnce()
    expect(visit.mock.calls[0][0]).toBe('/users')
    expect(visit.mock.calls[0][1]).toMatchObject({ method: 'get', preserveState: false })
  })

  it('merges data into the query string for GET visits', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {})
    const el = mount(() => (
      <Link href="/users" data={{ active: true }}>
        Users
      </Link>
    ))

    el.querySelector('a')!.click()

    expect(visit.mock.calls[0][0]).toBe('/users?active=true')
  })

  it('renders a button and preserves state for non-GET visits', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {})
    const el = mount(() => (
      <Link href="/logout" method="post" data={{ all: '1' }}>
        Logout
      </Link>
    ))

    const button = el.querySelector('button')!
    expect(button).not.toBeNull()
    expect(button.getAttribute('type')).toBe('button')

    button.click()

    expect(visit.mock.calls[0][0]).toBe('/logout')
    expect(visit.mock.calls[0][1]).toMatchObject({
      method: 'post',
      data: { all: '1' },
      preserveState: true,
    })
  })

  it('does not intercept modified clicks', () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => {})
    const el = mount(() => <Link href="/users">Users</Link>)

    el.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))

    expect(visit).not.toHaveBeenCalled()
  })
})
