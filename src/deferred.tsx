import {
  isSameUrlWithoutQueryOrHash,
  partialReloadRequestsSomeProps,
  router,
} from '@inertiajs/core'
import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import { getPath } from './get'
import usePage from './use-page'

export interface DeferredSlotProps {
  reloading: boolean
}

export interface InertiaDeferredProps {
  data: string | string[]
  children: JSX.Element | ((props: DeferredSlotProps) => JSX.Element)
  fallback: JSX.Element | (() => JSX.Element)
  rescue?: JSX.Element | ((props: DeferredSlotProps) => JSX.Element)
}

const renderSlot = (
  slot: JSX.Element | ((props: DeferredSlotProps) => JSX.Element),
  props: DeferredSlotProps,
): JSX.Element => (typeof slot === 'function' ? slot(props) : slot)

/**
 * Renders deferred prop content, a fallback while the prop is missing, and a
 * rescue slot for a prop the server reported in `rescuedProps`.
 *
 * Core loads `deferredProps` automatically after a page swap; this component
 * only decides what the page shows while that happens.
 */
export default function Deferred(props: InertiaDeferredProps): JSX.Element {
  const page = usePage()
  const [reloading, setReloading] = createSignal(false)
  const activeReloads = new Set<object>()

  const keys = createMemo(() => (Array.isArray(props.data) ? props.data : [props.data]))
  const propsAreDefined = createMemo(() =>
    keys().every((key) => getPath(page.props, key) !== undefined),
  )
  const hasRescuedProps = createMemo(() => {
    const rescued = page.rescuedProps ?? []
    return keys().some((key) => rescued.includes(key))
  })

  // Listeners belong to the component, not to the effect callback: Solid 2
  // cannot attach an onCleanup from inside an effect callback, so the old
  // shape leaked a pair of router listeners per mount.
  let offs: Array<() => void> = []
  onCleanup(() => {
    for (const off of offs) off()
    offs = []
    activeReloads.clear()
  })

  createEffect(keys, (wanted) => {
    for (const off of offs) off()
    offs = []
    activeReloads.clear()
    setReloading(false)

    offs = [
      router.on('start', (event) => {
        const visit = (event as { detail: { visit: unknown } }).detail.visit
        if (
          (visit as { preserveState?: unknown }).preserveState === true &&
          isSameUrlWithoutQueryOrHash(
            (visit as { url: URL }).url,
            typeof window !== 'undefined' ? window.location : (visit as { url: URL }).url,
          ) &&
          partialReloadRequestsSomeProps(visit as never, wanted)
        ) {
          activeReloads.add(visit as object)
          setReloading(true)
        }
      }),
      router.on('finish', (event) => {
        const visit = (event as { detail: { visit: unknown } }).detail.visit as object
        if (activeReloads.has(visit)) {
          activeReloads.delete(visit)
          setReloading(activeReloads.size > 0)
        }
      }),
    ]
  })

  const slot = () => renderSlot(props.children, { reloading: reloading() })
  const fallback = () =>
    hasRescuedProps() && props.rescue
      ? renderSlot(props.rescue, { reloading: reloading() })
      : typeof props.fallback === 'function'
        ? (props.fallback as () => JSX.Element)()
        : props.fallback

  return (
    <Show when={propsAreDefined() && !hasRescuedProps()} fallback={fallback()}>
      {slot()}
    </Show>
  )
}

export { Deferred }