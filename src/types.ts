import type { LayoutDefinition, Page, PageProps } from '@inertiajs/core'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'

/** A layout component: receives the current page props and the page subtree. */
export type InertiaLayout = Component<PageProps & { children?: JSX.Element }>

/** A layout with its own props and optional name for named layout props. */
export type InertiaLayoutDefinition = LayoutDefinition<InertiaLayout>

/** Every layout shape `normalizeLayouts` accepts. */
export type InertiaLayoutTuple = [InertiaLayout, Record<string, unknown>?]

export type InertiaLayoutValue =
  | InertiaLayout
  | InertiaLayoutDefinition
  | InertiaLayoutTuple
  | Array<InertiaLayout | InertiaLayoutDefinition | InertiaLayoutTuple>
  | Record<string, InertiaLayout | InertiaLayoutDefinition | InertiaLayoutTuple>

/**
 * A page component. `layout` is Inertia's persistent-layout convention:
 * one layout, an array from outermost to innermost, or a definition with
 * its own props and name.
 */
// biome-ignore lint/suspicious/noExplicitAny: page components narrow their own props
export type InertiaComponent<P extends Record<string, any> = any> = Component<P> & {
  layout?: InertiaLayoutValue
}

/** What `resolve` may return: the component itself or a module with a default export. */
export type ResolvedComponent = InertiaComponent | { default: InertiaComponent }

export type ResolveComponent = (name: string, page?: Page) => InertiaComponent | Promise<InertiaComponent>

export interface InertiaAppProps<SharedProps extends PageProps = PageProps> {
  initialPage: Page<SharedProps>
  initialComponent?: InertiaComponent
  resolveComponent: ResolveComponent
  title?: (title: string, page: Page) => string
  defaultLayout?: (name: string, page: Page) => unknown
}
