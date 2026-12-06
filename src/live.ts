import type { LiveChannel, LiveChannelTransport, LiveEventHandler } from '@inertiajs/core'

/** The small socket surface pulseLive needs; the DOM WebSocket fits it. */
export interface WebSocketLike {
  readyState: number
  send(data: string): void
  close(): void
  onopen: (() => void) | null
  onclose: (() => void) | null
  onerror: (() => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
}

export type WebSocketConstructor = new (url: string) => WebSocketLike

export interface PulseLiveOptions {
  /** The id sent as `sid`; the server excludes it from `toOthers`. */
  socketId?: string
  /** Reconnect after a dropped socket. Defaults to true. */
  reconnect?: boolean
  minReconnectDelay?: number
  maxReconnectDelay?: number
  /** Test seam; defaults to the global WebSocket. */
  WebSocket?: WebSocketConstructor
}

export type PulseLiveTransport = LiveChannelTransport & {
  /** Stop reconnecting and close the socket. */
  destroy(): void
}

const channelKey = (channel: LiveChannel): string => `${channel.type}:${channel.name}`

function makeSocketId(): string {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID()
  return `pulse-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function parseChannel(key: string): LiveChannel {
  const at = key.indexOf(':')
  return { type: key.slice(0, at), name: key.slice(at + 1) }
}

/**
 * The `@inertiajs/core` live transport over a pulse socket.
 *
 * One browser socket carries every channel. The server's envelope includes
 * the channel, so two channels that use the same event name do not cross
 * wires. A reconnect resubscribes every channel the page still wants.
 */
export default function pulseLive(url: string, options: PulseLiveOptions = {}): PulseLiveTransport {
  const Socket = options.WebSocket ?? (globalThis.WebSocket as unknown as WebSocketConstructor | undefined)
  const socketId = options.socketId ?? makeSocketId()
  const handlers = new Map<string, LiveEventHandler>()
  const statusListeners = new Set<(connected: boolean) => void>()

  let socket: WebSocketLike | null = null
  let connected = false
  let attempts = 0
  let closed = false
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined

  const notify = (value: boolean): void => {
    if (connected === value) return
    connected = value
    for (const callback of statusListeners) callback(value)
  }

  const send = (frame: unknown): boolean => {
    if (!socket || socket.readyState !== 1) return false
    socket.send(JSON.stringify(frame))
    return true
  }

  const subscribeFrame = (channel: LiveChannel): void => {
    send({ op: 'sub', channel: { type: channel.type, name: channel.name } })
  }

  const unsubscribeFrame = (channel: LiveChannel): void => {
    send({ op: 'unsub', channel: { type: channel.type, name: channel.name } })
  }

  const scheduleReconnect = (): void => {
    if (closed || options.reconnect === false) return
    const base = options.minReconnectDelay ?? 250
    const max = options.maxReconnectDelay ?? 5000
    const delay = Math.min(max, base * 2 ** attempts)
    attempts += 1
    clearTimeout(reconnectTimer)
    reconnectTimer = setTimeout(connect, delay)
  }

  function connect(): void {
    if (!Socket || closed) return

    const target = new URL(url, typeof window !== 'undefined' ? window.location.href : 'http://localhost')
    if (!target.searchParams.has('sid')) target.searchParams.set('sid', socketId)

    socket = new Socket(target.toString())

    socket.onopen = () => {
      attempts = 0
      notify(true)
      // Resubscribe after a reconnect. subscribeToChannel also sends the
      // frame when the socket is already open.
      for (const key of handlers.keys()) subscribeFrame(parseChannel(key))
    }

    socket.onclose = () => {
      notify(false)
      scheduleReconnect()
    }

    socket.onerror = () => {
      try {
        socket?.close()
      } catch {
        // The close handler schedules the reconnect.
      }
    }

    socket.onmessage = (event) => {
      let payload: unknown
      try {
        payload = JSON.parse(String(event.data))
      } catch {
        return
      }

      const envelope = (payload as { __inertia?: { channel?: LiveChannel } }).__inertia
      if (!envelope) return

      if (envelope.channel?.type && envelope.channel.name) {
        handlers.get(channelKey(envelope.channel))?.(payload)
        return
      }

      // Older servers did not include the channel. Deliver to every live
      // handler; core ignores events it did not subscribe to.
      for (const handler of handlers.values()) handler(payload)
    }
  }

  connect()

  return {
    socketId: () => socketId,

    eventName(payload: unknown): string | undefined {
      return (payload as { __inertia?: { event?: string } }).__inertia?.event
    },

    subscribeToChannel(channel: LiveChannel, handler: LiveEventHandler): () => void {
      const key = channelKey(channel)
      handlers.set(key, handler)
      subscribeFrame(channel)
      return () => {
        handlers.delete(key)
        unsubscribeFrame(channel)
      }
    },

    onStatusChange(callback: (connectedState: boolean) => void): () => void {
      statusListeners.add(callback)
      callback(connected)
      return () => statusListeners.delete(callback)
    },

    destroy(): void {
      closed = true
      clearTimeout(reconnectTimer)
      handlers.clear()
      statusListeners.clear()
      try {
        socket?.close()
      } catch {
        // Already closed.
      }
      socket = null
    },
  }
}

export { pulseLive }