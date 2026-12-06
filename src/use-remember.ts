import { router } from '@inertiajs/core'
import { createEffect, createSignal, type Accessor, type Setter } from 'solid-js'

/**
 * A value remembered through Inertia's history state.
 *
 * `excludeKeys` is evaluated on every write; the named fields are stripped
 * before the value is stored, which is how `useForm` avoids persisting
 * transient data.
 */
export default function useRemember<State>(
  initialState: State,
  key?: string,
  excludeKeys?: () => string[],
): [Accessor<State>, Setter<State>] {
  const [state, setState] = createSignal<State>(() => {
    const restored = router.restore<State>(key)
    return restored !== undefined ? restored : initialState
  })

  createEffect(state, (value) => {
    const keys = excludeKeys?.()
    if (keys && keys.length > 0 && typeof value === 'object' && value !== null) {
      const filtered = { ...(value as Record<string, unknown>) }
      for (const field of keys) delete filtered[field]
      router.remember(filtered, key)
    } else {
      router.remember(value, key)
    }
  })

  return [state, setState]
}

export { useRemember }