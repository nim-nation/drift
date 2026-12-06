import { afterEach, describe, expect, it, vi } from 'vitest'
import pulseLive, { type WebSocketLike } from '../../src/live'

class FakeSocket implements WebSocketLike {
  static instances: FakeSocket[] = []

  url: string
  readyState = 0
  sent: string[] = []
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null

  constructor(url: string) {
    this.url = url
    FakeSocket.instances.push(this)
  }

  send(data: string): void {
    this.sent.push(data)
  }

  close(): void {
    this.readyState = 3
    this.onclose?.()
  }

  open(): void {
    this.readyState = 1
    this.onopen?.()
  }

  receive(payload: unknown): void {
    this.onmessage?.({ data: JSON.stringify(payload) })
  }

  frames(): unknown[] {
    return this.sent.map((frame) => JSON.parse(frame))
  }
}

afterEach(() => {
  FakeSocket.instances = []
  vi.useRealTimers()
})

describe('pulseLive', () => {
  it('connects with a stable socket id and reports status', () => {
    const transport = pulseLive('/live', { WebSocket: FakeSocket, socketId: 'tab-1' })
    const socket = FakeSocket.instances[0]
    const statuses: boolean[] = []

    transport.onStatusChange?.((connected) => statuses.push(connected))
    socket.open()

    expect(socket.url).toContain('sid=tab-1')
    expect(transport.socketId?.()).toBe('tab-1')
    expect(statuses).toEqual([false, true])

    transport.destroy()
  })

  it('subscribes, routes by channel and unsubscribes', () => {
    const transport = pulseLive('/live', { WebSocket: FakeSocket, socketId: 'tab-1' })
    const socket = FakeSocket.instances[0]
    socket.open()

    const chat = vi.fn()
    const news = vi.fn()
    const offChat = transport.subscribeToChannel({ type: 'public', name: 'chat' }, chat)
    transport.subscribeToChannel({ type: 'public', name: 'news' }, news)

    expect(socket.frames()).toEqual([
      { op: 'sub', channel: { type: 'public', name: 'chat' } },
      { op: 'sub', channel: { type: 'public', name: 'news' } },
    ])

    socket.receive({
      __inertia: { event: 'created', props: { messages: [] }, channel: { type: 'public', name: 'chat' } },
    })

    expect(chat).toHaveBeenCalledOnce()
    expect(news).not.toHaveBeenCalled()

    offChat()
    expect(socket.frames().at(-1)).toEqual({
      op: 'unsub',
      channel: { type: 'public', name: 'chat' },
    })

    transport.destroy()
  })

  it('resubscribes every channel after a reconnect', () => {
    vi.useFakeTimers()

    const transport = pulseLive('/live', {
      WebSocket: FakeSocket,
      socketId: 'tab-1',
      minReconnectDelay: 10,
      maxReconnectDelay: 10,
    })
    const first = FakeSocket.instances[0]
    first.open()

    transport.subscribeToChannel({ type: 'private', name: 'inbox' }, vi.fn())
    first.close()

    vi.advanceTimersByTime(10)
    const second = FakeSocket.instances[1]
    second.open()

    expect(second.frames()).toContainEqual({
      op: 'sub',
      channel: { type: 'private', name: 'inbox' },
    })

    transport.destroy()
  })

  it('does not reconnect after destroy', () => {
    vi.useFakeTimers()

    const transport = pulseLive('/live', {
      WebSocket: FakeSocket,
      minReconnectDelay: 10,
      maxReconnectDelay: 10,
    })
    const socket = FakeSocket.instances[0]
    socket.open()

    transport.destroy()
    vi.advanceTimersByTime(1000)

    expect(FakeSocket.instances).toHaveLength(1)
  })
})