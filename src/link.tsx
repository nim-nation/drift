import {
  config,
  isUrlMethodPair,
  mergeDataIntoQueryString,
  router,
  shouldIntercept,
  type CacheForOption,
  type LinkPrefetchOption,
  type Method,
  type PreserveStateOption,
  type QueryStringArrayFormatOption,
  type RequestPayload,
  type UrlMethodPair,
  type VisitOptions,
} from '@inertiajs/core'
import { dynamic, isServer, type ComponentProps, type JSX, type ValidComponent } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup } from 'solid-js'

interface LinkOwnProps {
  href: string | UrlMethodPair
  method?: Method
  data?: RequestPayload
  headers?: Record<string, string>
  replace?: boolean
  preserveScroll?: boolean
  preserveState?: PreserveStateOption
  preserveUrl?: boolean
  only?: string[]
  except?: string[]
  reset?: string[]
  queryStringArrayFormat?: QueryStringArrayFormatOption
  viewTransition?: boolean
  prefetch?: boolean | LinkPrefetchOption | LinkPrefetchOption[]
  cacheFor?: CacheForOption | CacheForOption[]
  cacheTags?: string | string[]
  as?: ValidComponent
  children?: JSX.Element
  onClick?: (event: MouseEvent) => void
  onCancelToken?: VisitOptions['onCancelToken']
  onBefore?: VisitOptions['onBefore']
  onStart?: VisitOptions['onStart']
  onProgress?: VisitOptions['onProgress']
  onFinish?: VisitOptions['onFinish']
  onCancel?: VisitOptions['onCancel']
  onSuccess?: VisitOptions['onSuccess']
  onError?: VisitOptions['onError']
  onHttpException?: VisitOptions['onHttpException']
  onNetworkError?: VisitOptions['onNetworkError']
  onFlash?: VisitOptions['onFlash']
  onPrefetching?: VisitOptions['onPrefetching']
  onPrefetched?: VisitOptions['onPrefetched']
}

export type InertiaLinkProps<T extends ValidComponent = 'a'> = Omit<ComponentProps<T>, keyof LinkOwnProps> &
  LinkOwnProps & { as?: T }

const LINK_KEYS = [
  'href',
  'method',
  'data',
  'headers',
  'replace',
  'preserveScroll',
  'preserveState',
  'preserveUrl',
  'only',
  'except',
  'reset',
  'queryStringArrayFormat',
  'viewTransition',
  'prefetch',
  'cacheFor',
  'cacheTags',
  'as',
  'children',
  'onClick',
  'onCancelToken',
  'onBefore',
  'onStart',
  'onProgress',
  'onFinish',
  'onCancel',
  'onSuccess',
  'onError',
  'onHttpException',
  'onNetworkError',
  'onFlash',
  'onPrefetching',
  'onPrefetched',
] as const

/**
 * Inertia link.
 *
 * Renders an `<a>` for GET visits and a `<button>` for the rest (unless
 * `as` says otherwise), intercepts unmodified clicks, and delegates the
 * actual visit to `router.visit`. Prefetch modes ride `router.prefetch`.
 */
export default function Link<T extends ValidComponent = 'a'>(props: InertiaLinkProps<T>): JSX.Element {
  const attrs = omit(props, ...LINK_KEYS)
  const [inFlight, setInFlight] = createSignal(0)
  let hoverTimeout: ReturnType<typeof setTimeout> | undefined

  const method = createMemo<Method>(() => {
    const href = props.href
    return isUrlMethodPair(href) ? href.method : ((props.method ?? 'get').toLowerCase() as Method)
  })

  const as = createMemo<ValidComponent>(() => {
    const value = props.as
    if (value === undefined) return method() === 'get' ? 'a' : 'button'
    if (typeof value === 'string' && value.toLowerCase() === 'a' && method() !== 'get') return 'button'
    return value
  })

  const merged = createMemo(() =>
    mergeDataIntoQueryString(
      method(),
      isUrlMethodPair(props.href) ? props.href.url : props.href,
      props.data ?? {},
      props.queryStringArrayFormat,
    ),
  )
  const url = createMemo(() => merged()[0])
  const data = createMemo(() => merged()[1])

  const baseOptions = createMemo<VisitOptions>(() => ({
    method: method(),
    data: data() as RequestPayload,
    preserveScroll: props.preserveScroll,
    preserveState: props.preserveState ?? method() !== 'get',
    preserveUrl: props.preserveUrl,
    replace: props.replace,
    only: props.only,
    except: props.except,
    reset: props.reset,
    headers: props.headers,
    viewTransition: props.viewTransition,
  }))

  const prefetchModes = createMemo<LinkPrefetchOption[]>(() => {
    const prefetch = props.prefetch
    if (prefetch === true) return ['hover']
    if (!prefetch) return []
    return Array.isArray(prefetch) ? prefetch : [prefetch]
  })

  const prefetch = () => {
    if (isServer) return
    router.prefetch(url(), baseOptions(), {
      cacheFor: props.cacheFor ?? config.get('prefetch.cacheFor'),
      cacheTags: props.cacheTags ?? [],
    })
  }

  const onClick = (event: MouseEvent) => {
    props.onClick?.(event)
    if (!shouldIntercept(event)) return

    event.preventDefault()
    router.visit(url(), {
      ...baseOptions(),
      onCancelToken: props.onCancelToken,
      onBefore: props.onBefore,
      onStart(visit) {
        setInFlight((count) => count + 1)
        props.onStart?.(visit)
      },
      onProgress: props.onProgress,
      onFinish(visit) {
        setInFlight((count) => count - 1)
        props.onFinish?.(visit)
      },
      onCancel: props.onCancel,
      onSuccess: props.onSuccess,
      onError: props.onError,
      onHttpException: props.onHttpException,
      onNetworkError: props.onNetworkError,
      onFlash: props.onFlash,
    })
  }

  const onMouseEnter = () => {
    if (!prefetchModes().includes('hover')) return
    hoverTimeout = setTimeout(prefetch, config.get('prefetch.hoverDelay'))
  }

  const onMouseLeave = () => clearTimeout(hoverTimeout)

  const onMouseDown = (event: MouseEvent) => {
    if (prefetchModes().includes('click') && shouldIntercept(event)) prefetch()
  }

  createEffect(
    () => prefetchModes(),
    (modes) => {
      if (modes.includes('mount')) prefetch()
    },
  )

  onCleanup(() => clearTimeout(hoverTimeout))

  const Dynamic = dynamic(() => as())

  return (
    <Dynamic
      {...attrs}
      href={as() === 'a' ? url() : undefined}
      type={as() === 'button' ? 'button' : undefined}
      data-loading={inFlight() > 0 ? '' : undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onMouseDown={onMouseDown}
    >
      {props.children}
    </Dynamic>
  )
}
