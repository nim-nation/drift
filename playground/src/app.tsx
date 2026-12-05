import { createInertiaApp } from '../../src'
import type { InertiaComponent } from '../../src'

createInertiaApp({
  resolve: (name) => {
    const pages = import.meta.glob('./Pages/**/*.tsx')
    const page = pages[`./Pages/${name}.tsx`]
    if (!page) throw new Error(`Unknown page: ${name}`)
    return page() as Promise<{ default: InertiaComponent }>
  },
  progress: { color: '#4f46e5' },
  title: (title) => `${title} · drift playground`,
})
