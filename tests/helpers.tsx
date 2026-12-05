import type { Page } from '@inertiajs/core'
import { render } from '@solidjs/web'

export function makePage(overrides: Partial<Page> = {}): Page {
  return {
    component: 'Home',
    props: { errors: {} },
    url: '/',
    version: '1',
    flash: {},
    rescuedProps: [],
    rememberedState: {},
    ...overrides,
  } as Page
}

export function createHost() {
  const container = document.createElement('div')
  document.body.appendChild(container)

  let dispose: (() => void) | undefined

  return {
    container,
    mount(ui: () => unknown) {
      dispose = render(ui as never, container)
      return container
    },
    cleanup() {
      dispose?.()
      container.remove()
    },
  }
}
