import type { Page, PageProps } from '@inertiajs/core'
import type { JSX } from '@solidjs/web'
import type { Component } from 'solid-js'

/** A layout component: receives the current page props and the page subtree. */
export type InertiaLayout = Component<PageProps & { children?: JSX.Element }>

/**
 * A page component. `layout` is Inertia's persistent-layout convention:
 * one layout or an array from outermost to innermost.
 */
// biome-ignore lint/suspicious/noExplicitAny: page components narrow their own props
export type InertiaComponent<P extends Record<string, any> = any> = Component<P> & {
  layout?: InertiaLayout | InertiaLayout[]
}

/** What `resolve` may return: the component itself or a module with a default export. */
export type ResolvedComponent = InertiaComponent | { default: InertiaComponent }

export type ResolveComponent = (name: string, page?: Page) => InertiaComponent | Promise<InertiaComponent>

export interface InertiaAppProps<SharedProps extends PageProps = PageProps> {
  initialPage: Page<SharedProps>
  initialComponent?: InertiaComponent
  resolveComponent: ResolveComponent
  title?: (title: string, page: Page) => string
}
