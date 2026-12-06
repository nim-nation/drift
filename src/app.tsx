import { normalizeLayouts, router, type Page, type PageProps } from '@inertiajs/core'
import { dynamic, type JSX } from '@solidjs/web'
import { cloneDeep } from 'es-toolkit'
import {
  Errored,
  Show,
  createMemo,
  createSignal,
  createStore,
  merge,
  reconcile,
} from 'solid-js'
import ErrorPage from './error-page'
import HeadContext from './head-context'
import { layoutPropsSnapshot, resetLayoutProps } from './layout-props'
import PageContext from './page-context'
import type { InertiaAppProps, InertiaComponent, InertiaLayout } from './types'

type LayoutNode = {
  component: InertiaLayout | (() => JSX.Element)
  props?: Record<string, unknown>
  name?: string
  child?: LayoutNode
}

const isComponentValue = (value: unknown): value is (props: Record<string, unknown>) => JSX.Element =>
  typeof value === 'function'

const asComponent = (component: InertiaComponent | InertiaLayout | undefined) =>
  component as ((props: Record<string, unknown>) => JSX.Element) | undefined

/**
 * The Inertia client root.
 *
 * Inertia owns the network and history; this component owns the reactive
 * binding: the page object lives in a store, page and layout components are
 * stable `dynamic()` sources, and a non-preserving visit remounts the page
 * through a keyed `<Show>`.
 */
export default function App<SharedProps extends PageProps = PageProps>(
  props: InertiaAppProps<SharedProps>,
): JSX.Element {
  const [page, setPage] = createStore<Page<SharedProps>>({
    ...cloneDeep(props.initialPage),
    flash: props.initialPage.flash ?? {},
  })
  const [component, setComponent] = createSignal<InertiaComponent | null>(() => props.initialComponent ?? null)
  const [visitKey, setVisitKey] = createSignal(1)

  router.init({
    initialPage: props.initialPage,
    resolveComponent: props.resolveComponent,
    onFlash(flash) {
      setPage((draft) => {
        draft.flash = flash
      })
    },
    async swapComponent({ component: nextComponent, page: nextPage, preserveState }) {
      setComponent(() => nextComponent as InertiaComponent)
      setPage(reconcile(cloneDeep(nextPage) as Page<SharedProps>))
      if (!preserveState) {
        resetLayoutProps()
        setVisitKey((key) => key + 1)
      }
    },
  })

  const titleCallback = (title: string, current: Page) =>
    props.title ? props.title(title, current) : title

  const PageOutlet = dynamic(() => asComponent(component() ?? undefined))

  // The leaf of the layout tree. Its identity is stable, so layouts keep
  // their owner across visits; the keyed Show is what remounts the page.
  const renderPage = (): JSX.Element => (
    <Show keyed when={visitKey()}>
      {(_key) => (
        <Errored fallback={(error, reset) => <ErrorPage error={error()} reset={reset} />}>
          <PageOutlet {...merge(() => page.props)} />
        </Errored>
      )}
    </Show>
  )

  const layoutTree = createMemo<LayoutNode>(() => {
    const layout = component()?.layout
    const effective = layout ?? props.defaultLayout?.(page.component, page)
    const layouts = normalizeLayouts(effective, isComponentValue)

    return layouts.reduceRight<LayoutNode>(
      (child, entry) => ({
        component: entry.component as InertiaLayout,
        props: entry.props,
        name: entry.name,
        child,
      }),
      { component: renderPage },
    )
  })

  const RenderLayout = (layoutProps: { node?: LayoutNode }): JSX.Element => {
    const Layout = dynamic(() => asComponent(layoutProps.node?.component))

    return (
      <Layout
        {...merge(
          () => page.props,
          () => {
            const node = layoutProps.node
            const dynamic = layoutPropsSnapshot()
            return {
              ...node?.props,
              ...dynamic.shared,
              ...(node?.name ? dynamic.named[node.name] : {}),
            }
          },
          {
            get children() {
              // Resolve descendants inside the layout's owner and context.
              return <RenderLayout node={layoutProps.node?.child} />
            },
          },
        )}
      />
    )
  }
  return (
    <HeadContext value={titleCallback}>
      <PageContext value={page}>
        <RenderLayout node={layoutTree()} />
      </PageContext>
    </HeadContext>
  )
}
