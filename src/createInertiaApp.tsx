import {
  config,
  configureLive,
  getInitialPageFromDOM,
  http as httpModule,
  router,
  setupProgress,
  type HeadManagerTitleCallback,
  type HttpClient,
  type HttpClientOptions,
  type LiveOption,
  type Page,
  type PageProps,
  type ProgressOptions,
} from '@inertiajs/core'
import { render } from '@solidjs/web'
import type { Component } from 'solid-js'
import App from './app'
import type { InertiaAppProps, ResolveComponent, ResolvedComponent } from './types'

export interface CreateInertiaAppOptions<SharedProps extends PageProps = PageProps> {
  /** Root element id. Defaults to `app`. */
  id?: string
  /** Resolves a page name to a Solid component. */
  resolve: (name: string, page: Page<SharedProps>) => ResolvedComponent | Promise<ResolvedComponent>
  /** Mounts the app. When omitted, drift renders `<App />` into the root element. */
  setup?: (options: {
    el: HTMLElement
    App: Component<InertiaAppProps<SharedProps>>
    props: InertiaAppProps<SharedProps>
  }) => void
  progress?: ProgressOptions | false
  title?: HeadManagerTitleCallback
  defaults?: Parameters<typeof config.replace>[0]
  nonce?: string
  http?: HttpClient | HttpClientOptions
  /** Live props transport. Use pulseLive('/live') for the pulse adapter. */
  live?: LiveOption
  /** Default layout resolver for pages that do not define `layout`. */
  layout?: (name: string, page: Page) => unknown
}

/**
 * Boots an Inertia v3 app on Solid 2.
 *
 * Client-side only: the initial page is read from the `data-page` script,
 * the page component is imported, and the app is mounted into the root
 * element. All protocol work stays in `@inertiajs/core`.
 */
export async function createInertiaApp<SharedProps extends PageProps = PageProps>(
  options: CreateInertiaAppOptions<SharedProps>,
): Promise<void> {
  const { id = 'app', resolve, setup, progress, title, defaults, nonce, http, live, layout } = options

  if (defaults) config.replace(defaults)
  if (nonce) config.set('nonce', nonce)
  if (http) httpModule.setClient(http)
  if (live) configureLive(live)

  const initialPage = getInitialPageFromDOM<Page<SharedProps>>(id)
  if (!initialPage) {
    throw new Error(`drift: could not find the initial page in <script data-page="${id}">.`)
  }

  const resolveComponent: ResolveComponent = async (name, page) => {
    const resolved = await resolve(name, page as Page<SharedProps>)
    const component = (resolved as { default?: ResolvedComponent }).default ?? resolved
    if (!component) throw new Error(`drift: the page component "${name}" resolved to nothing.`)
    return component as ReturnType<ResolveComponent> extends Promise<infer R> ? R : never
  }

  const [initialComponent] = await Promise.all([
    resolveComponent(initialPage.component, initialPage),
    router.decryptHistory().catch(() => undefined),
  ])

  const props: InertiaAppProps<SharedProps> = {
    initialPage,
    initialComponent,
    resolveComponent,
    title,
    defaultLayout: layout,
  }

  const el = document.getElementById(id)
  if (!el) throw new Error(`drift: could not find the root element "#${id}".`)

  if (setup) {
    setup({ el, App, props })
  } else {
    render(() => <App {...props} />, el)
  }

  if (progress !== false) setupProgress(progress)
}

export default createInertiaApp
