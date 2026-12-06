import {
  createLayoutPropsStore,
  type LayoutProps,
  type NamedLayoutProps,
} from '@inertiajs/core'
import { createStore, reconcile } from 'solid-js'

const store = createLayoutPropsStore()
const [layoutState, setLayoutState] = createStore(store.get())

const sync = () => setLayoutState(reconcile(store.get()))

store.subscribe(sync)

export function setLayoutProps(props: Partial<LayoutProps>): void
export function setLayoutProps<K extends keyof NamedLayoutProps>(
  name: K,
  props: Partial<NamedLayoutProps[K]>,
): void
export function setLayoutProps(
  nameOrProps: string | Record<string, unknown>,
  props?: Record<string, unknown>,
): void {
  if (typeof nameOrProps === 'string') store.setFor(nameOrProps, props ?? {})
  else store.set(nameOrProps)
  sync()
}

export function resetLayoutProps(): void {
  store.reset()
  sync()
}

export function useLayoutProps() {
  return layoutState
}

export function layoutPropsSnapshot() {
  return layoutState
}