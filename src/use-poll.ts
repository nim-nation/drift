import { router, type PollOptions, type ReloadOptions } from '@inertiajs/core'
import { createEffect, createSignal, onCleanup } from 'solid-js'

export interface UsePollResult {
  stop: () => void
  start: () => void
  polling: () => boolean
}

/**
 * Polls the current page on an interval. The returned `polling` accessor is
 * reactive; `start`/`stop` map to the core poll's start/destroy.
 */
export default function usePoll(
  interval: number,
  requestOptions: ReloadOptions | (() => ReloadOptions) = {},
  options: PollOptions = { autoStart: true },
): UsePollResult {
  const [polling, setPolling] = createSignal(options.autoStart ?? true)
  let poll: ReturnType<typeof router.poll> | undefined

  onCleanup(() => poll?.destroy())

  createEffect(() => undefined, () => {
    poll = router.poll(interval, requestOptions, { ...options, autoStart: options.autoStart ?? true })
  })

  return {
    stop: () => {
      poll?.stop()
      setPolling(false)
    },
    start: () => {
      poll?.start()
      setPolling(true)
    },
    polling,
  }
}

export { usePoll }