import {
  getScrollableParent,
  useInfiniteScroll,
  type InfiniteScrollActionSlotProps,
  type InfiniteScrollComponentBaseProps,
  type InfiniteScrollSlotProps,
  type ReloadOptions,
  type UseInfiniteScrollProps,
} from '@inertiajs/core'
import { Dynamic, type JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, type Accessor } from 'solid-js'
import usePage from './use-page'

export interface InertiaInfiniteScrollProps extends InfiniteScrollComponentBaseProps {
  children: JSX.Element | ((props: InfiniteScrollSlotProps) => JSX.Element)
  previous?: JSX.Element | ((props: InfiniteScrollActionSlotProps) => JSX.Element)
  next?: JSX.Element | ((props: InfiniteScrollActionSlotProps) => JSX.Element)
  loading?: JSX.Element | ((props: InfiniteScrollActionSlotProps) => JSX.Element)
  params?: ReloadOptions
  startElement?: string
  endElement?: string
  itemsElement?: string
  /** Native attributes for the items element. */
  [key: string]: unknown
}

const INFINITE_SCROLL_KEYS = [
  'data',
  'buffer',
  'as',
  'manual',
  'manualAfter',
  'preserveUrl',
  'reverse',
  'autoScroll',
  'onlyNext',
  'onlyPrevious',
  'children',
  'previous',
  'next',
  'loading',
  'params',
  'startElement',
  'endElement',
  'itemsElement',
] as const

const renderAction = (
  slot: JSX.Element | ((props: InfiniteScrollActionSlotProps) => JSX.Element) | undefined,
  props: InfiniteScrollActionSlotProps,
): JSX.Element => (typeof slot === 'function' ? slot(props) : (slot ?? null))

/**
 * Infinite scroll over the page's `scrollProps`.
 *
 * The start/end sentinels trigger a partial reload of the paginated prop.
 * Core owns the request, merge and scroll preservation. `manual` and
 * `manualAfter` disable the automatic triggers; the slots can still call
 * `fetch` themselves.
 */
export default function InfiniteScroll(props: InertiaInfiniteScrollProps): JSX.Element {
  const attrs = omit(props, ...INFINITE_SCROLL_KEYS)
  const page = usePage()
  const scrollProp = () => page.scrollProps?.[props.data]

  const [loadingPrevious, setLoadingPrevious] = createSignal(false)
  const [loadingNext, setLoadingNext] = createSignal(false)
  const [requestCount, setRequestCount] = createSignal(0)
  const [hasPrevious, setHasPrevious] = createSignal(false)
  const [hasNext, setHasNext] = createSignal(false)

  createEffect(scrollProp, (current) => {
    if (!current) return
    setHasPrevious(Boolean(current.previousPage))
    setHasNext(Boolean(current.nextPage))
  })

  let startEl: HTMLElement | null = null
  let endEl: HTMLElement | null = null
  let itemsEl: HTMLElement | null = null
  let resolvedStart: HTMLElement | null = null
  let resolvedEnd: HTMLElement | null = null
  let resolvedItems: HTMLElement | null = null
  const [elementsReady, setElementsReady] = createSignal(0)
  const [setupDone, setSetupDone] = createSignal(false)

  const instance = useInfiniteScroll({
    getPropName: () => props.data,
    inReverseMode: () => props.reverse ?? false,
    shouldFetchNext: () => !props.onlyPrevious,
    shouldFetchPrevious: () => !props.onlyNext,
    shouldPreserveUrl: () => props.preserveUrl ?? false,
    getReloadOptions: () => props.params ?? {},
    getTriggerMargin: () => props.buffer ?? 0,
    getStartElement: () => resolvedStart as HTMLElement,
    getEndElement: () => resolvedEnd as HTMLElement,
    getItemsElement: () => resolvedItems as HTMLElement,
    getScrollableParent: () => (resolvedItems ? getScrollableParent(resolvedItems) : null),
    onBeforePreviousRequest: () => setLoadingPrevious(true),
    onBeforeNextRequest: () => setLoadingNext(true),
    onCompletePreviousRequest: ({ completed }: { completed: boolean }) => {
      setLoadingPrevious(false)
      if (completed) syncState()
    },
    onCompleteNextRequest: ({ completed }: { completed: boolean }) => {
      setLoadingNext(false)
      if (completed) syncState()
    },
    onDataReset: syncState,
  })

  const resolve = (selector: string | undefined, fallback: HTMLElement | null): HTMLElement | null =>
    selector ? (document.querySelector(selector) as HTMLElement | null) : fallback

  const manualMode = () =>
    Boolean(props.manual || (props.manualAfter && requestCount() >= props.manualAfter))

  function syncState() {
    setRequestCount(instance.dataManager.getRequestCount())
    setHasPrevious(instance.dataManager.hasPrevious())
    setHasNext(instance.dataManager.hasNext())
  }

  createEffect(
    () => ({
      ready: elementsReady(),
      start: props.startElement,
      end: props.endElement,
      items: props.itemsElement,
    }),
    () => {
      if (setupDone()) return
      resolvedStart = resolve(props.startElement, startEl)
      resolvedEnd = resolve(props.endElement, endEl)
      resolvedItems = resolve(props.itemsElement, itemsEl)
      if (!resolvedStart || !resolvedEnd || !resolvedItems) return

      instance.elementManager.setupObservers()
      instance.elementManager.processServerLoadedElements(instance.dataManager.getLastLoadedPage())
      syncState()
      if (!manualMode()) instance.elementManager.enableTriggers()
      setSetupDone(true)
    },
  )

  createEffect(
    () => ({
      ready: elementsReady(),
      auto: props.autoScroll ?? props.reverse ?? false,
    }),
    () => {
      if (!(props.autoScroll ?? props.reverse ?? false)) return
      const parent = resolvedItems ? getScrollableParent(resolvedItems) : null
      if (parent) parent.scrollTo({ top: parent.scrollHeight, behavior: 'instant' })
      else if (typeof window !== 'undefined') {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
      }
    },
  )

  onCleanup(() => instance.flush())
  const shared = () => ({
    loadingPrevious: loadingPrevious(),
    loadingNext: loadingNext(),
    hasPrevious: hasPrevious(),
    hasNext: hasNext(),
  })

  const previousProps = (): InfiniteScrollActionSlotProps => ({
    loading: loadingPrevious(),
    fetch: () => instance.dataManager.fetchPrevious(),
    autoMode: !manualMode() && !props.onlyNext,
    manualMode: manualMode() || Boolean(props.onlyNext),
    hasMore: hasPrevious(),
    ...shared(),
  })

  const nextProps = (): InfiniteScrollActionSlotProps => ({
    loading: loadingNext(),
    fetch: () => instance.dataManager.fetchNext(),
    autoMode: !manualMode() && !props.onlyPrevious,
    manualMode: manualMode() || Boolean(props.onlyPrevious),
    hasMore: hasNext(),
    ...shared(),
  })

  const slotProps: Accessor<InfiniteScrollSlotProps> = () => ({
    loading: loadingPrevious() || loadingNext(),
    loadingPrevious: loadingPrevious(),
    loadingNext: loadingNext(),
  })

  const items = () =>
    typeof props.children === 'function'
      ? (props.children as (props: InfiniteScrollSlotProps) => JSX.Element)(slotProps())
      : props.children

  const loadingIndicator = (action: InfiniteScrollActionSlotProps) =>
    action.loading ? renderAction(props.loading, action) : null

  return (
    <>
      <div
        ref={(node: HTMLElement) => {
          startEl = node
          setElementsReady((n) => n + 1)
        }}
      >
        {renderAction(props.previous, previousProps()) ?? loadingIndicator(previousProps())}
      </div>

      <Dynamic
        {...attrs}
        component={props.as ?? 'div'}
        ref={(node: HTMLElement) => {
          itemsEl = node
          setElementsReady((n) => n + 1)
        }}
      >
        {items()}
      </Dynamic>

      <div
        ref={(node: HTMLElement) => {
          endEl = node
          setElementsReady((n) => n + 1)
        }}
      >
        {renderAction(props.next, nextProps()) ?? loadingIndicator(nextProps())}
      </div>
    </>
  )
}

export { InfiniteScroll }