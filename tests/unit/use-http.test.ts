import { http, type HttpClient } from '@inertiajs/core'
import { createRoot } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useHttp, { type InertiaHttp } from '../../src/use-http'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useHttp', () => {
  it('submits JSON and exposes the decoded response', async () => {
    const request = vi.fn().mockResolvedValue({
      status: 200,
      data: JSON.stringify({ ok: true }),
      headers: {},
    })
    vi.spyOn(http, 'getClient').mockReturnValue({ request } as unknown as HttpClient)

    let api!: InertiaHttp<{ name: string }, { ok: boolean }>
    const dispose = createRoot((disposeRoot) => {
      api = useHttp<{ name: string }, { ok: boolean }>('post', '/api', { name: 'Ada' })
      return disposeRoot
    })

    const result = await api.submit()

    expect(result).toEqual({ ok: true })
    expect(api.response).toEqual({ ok: true })
    expect(api.processing).toBe(false)

    const config = request.mock.calls[0][0]
    expect(config.method).toBe('post')
    expect(config.url).toBe('/api')
    expect(config.data).toBe(JSON.stringify({ name: 'Ada' }))
    expect(config.headers['Content-Type']).toBe('application/json')

    dispose()
  })

  it('maps a 422 response into errors', async () => {
    const request = vi.fn().mockResolvedValue({
      status: 422,
      data: JSON.stringify({ errors: { name: 'Required' } }),
      headers: {},
    })
    vi.spyOn(http, 'getClient').mockReturnValue({ request } as unknown as HttpClient)

    let api!: InertiaHttp<{ name: string }>
    const dispose = createRoot((disposeRoot) => {
      api = useHttp<{ name: string }>('post', '/api', { name: '' })
      return disposeRoot
    })

    await api.post('/api')

    expect(api.errors.name).toBe('Required')

    dispose()
  })
})