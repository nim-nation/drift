import { propRefreshes } from '@inertiajs/core'
import { createSignal, onCleanup } from 'solid-js'
import { getPath } from './get'
import usePage from './use-page'

export interface InertiaProp<T> {
  value: T | undefined
  loading: boolean
  loaded: boolean
}

/**
 * One prop by name, with the refresh state core tracks for deferred and
 * live props. Getters keep it reactive inside JSX.
 */
export default function useProp<T = unknown>(name: string): InertiaProp<T> {
  const page = usePage()
  const [loading, setLoading] = createSignal(propRefreshes.isRefreshing(name))

  const off = propRefreshes.onChange(() => setLoading(propRefreshes.isRefreshing(name)))
  onCleanup(off)

  return {
    get value() {
      return getPath(page.props, name) as T | undefined
    },
    get loading() {
      return loading()
    },
    get loaded() {
      return getPath(page.props, name) !== undefined
    },
  }
}

export { useProp }