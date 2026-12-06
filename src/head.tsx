import { useHead, type JSX } from '@solidjs/web'
import { useContext } from 'solid-js'
import HeadContext from './head-context'
import usePage from './use-page'

/** A head element: meta, link, style, script or base. */
export interface HeadTag {
  tag: 'meta' | 'link' | 'style' | 'script' | 'base'
  props: Record<string, unknown>
  key?: string
}

export interface InertiaHeadProps {
  /** The raw title; the createInertiaApp callback is applied here. */
  title?: string
  tags?: HeadTag[]
  children?: HeadTag | HeadTag[]
}

/**
 * Inertia head management on top of Solid 2's `useHead`.
 *
 * The title callback comes from `createInertiaApp({ title })`; tags are
 * owned by the component, so they disappear when the page unmounts. For the
 * SSR-only server head, Solid's server render collects the same registry.
 */
export default function Head(props: InertiaHeadProps): JSX.Element {
  const applyTitle = useContext(HeadContext)
  const page = usePage()

  useHead(() => {
    const list: unknown[] = []

    if (props.title !== undefined) {
      list.push({
        tag: 'title',
        props: { children: applyTitle(props.title, page) },
      })
    }

    const children = Array.isArray(props.children) ? props.children : props.children ? [props.children] : []
    for (const tag of [...(props.tags ?? []), ...children]) list.push(tag)

    return list as never
  })

  return null as unknown as JSX.Element
}

