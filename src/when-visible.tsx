import { router, type ReloadOptions } from '@inertiajs/core'
import { Dynamic, type JSX, type ValidComponent } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import { getPath } from './get'
import usePage from './use-page'

export interface WhenVisibleSlotProps {
  fetching: boolean
}

export interface InertiaWhenVisibleProps {
  children: JSX.Element | ((props: WhenVisibleSlotProps) => JSX.Element)
  fallback?: JSX.Element | (() => JSX.Element)
  data?: string | string[]
  params?: ReloadOptions
  buffer?: number
  as?: ValidComponent
  always?: boolean
}

/**
 * Reloads the named props when the element enters the viewport.
 *
 * `always` keeps observing after the first load; otherwise the observer
 * disconnects once the props arrive.
 */
export default function WhenVisible(props: InertiaWhenVisibleProps): JSX.Element {
  const page = usePage()
  const keys = createMemo(() => (props.data ? (Array.isArray(props.data) ? props.data : [props.data]) : []))
  const initialLoaded = () =>
    keys().length > 0 && keys().every((key) => getPath(page.props, key) !== undefined)
  const [loaded, setLoaded] = createSignal(initialLoaded())
  const [fetching, setFetching] = createSignal(false)

  let element: HTMLElement | undefined
  let observer: IntersectionObserver | undefined
  let inFlight = false

  onCleanup(() => observer?.disconnect())

  const reload = () => {
    if (inFlight) return
    if (!props.always && loaded()) return

    inFlight = true
    setFetching(true)

    const options: ReloadOptions = {
      preserveErrors: true,
      ...props.params,
    }
    if (props.data) options.only = keys()

    router.reload({
      ...options,
      onStart: (visit) => {
        inFlight = true
        setFetching(true)
        options.onStart?.(visit)
      },
      onFinish: (visit) => {
        setLoaded(true)
        inFlight = false
        setFetching(false)
        options.onFinish?.(visit)
        if (!props.always) observer?.disconnect()
      },
    })
  }

  createEffect(() => props.data, () => {
    if (!element || (loaded() && !props.always)) return

    observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) reload()
      },
      { rootMargin: `${props.buffer ?? 0}px` },
    )
    observer.observe(element)
  })

  const slot = () =>
    typeof props.children === 'function'
      ? (props.children as (props: WhenVisibleSlotProps) => JSX.Element)({ fetching: fetching() })
      : props.children
  const fallback = () =>
    typeof props.fallback === 'function'
      ? (props.fallback as () => JSX.Element)()
      : (props.fallback ?? null)

  return (
    <Show when={props.always || !loaded()} fallback={slot()}>
      <Dynamic
        component={props.as ?? 'div'}
        ref={(node: HTMLElement) => {
          element = node
        }}
      >
        {loaded() ? slot() : fallback()}
      </Dynamic>
    </Show>
  )
}

export { WhenVisible }