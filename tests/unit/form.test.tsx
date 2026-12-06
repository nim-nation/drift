import { router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Form from '../../src/form/form'
import { createHost } from '../helpers'

const host = createHost()

afterEach(() => {
  host.cleanup()
  vi.restoreAllMocks()
})

describe('Form', () => {
  it('submits the native form data through the router', () => {
    const post = vi.spyOn(router, 'post').mockImplementation(() => {})

    const el = host.mount(() => (
      <Form action="/users" method="post" class="stack">
        <input name="name" value="Ada" />
        <button type="submit">Save</button>
      </Form>
    ))

    flush()
    el.querySelector('button')!.click()

    expect(el.querySelector('form')!.className).toBe('stack')
    expect(post).toHaveBeenCalledOnce()
    expect(post.mock.calls[0][0]).toBe('/users')
    expect(post.mock.calls[0][1]).toEqual({ name: 'Ada' })
  })

  it('exposes slot props and resets on success', async () => {
    let options: Record<string, unknown> | undefined
    const post = vi.spyOn(router, 'post').mockImplementation((_url, _data, visitOptions) => {
      options = visitOptions as Record<string, unknown>
    })

    let exposed: { processing: boolean; isDirty: boolean } | undefined
    const el = host.mount(() => (
      <Form action="/users" method="post" resetOnSuccess>
        {(slot) => {
          exposed = slot
          return (
            <>
              <input name="name" value="Ada" />
              <button type="submit">Save</button>
            </>
          )
        }}
      </Form>
    ))

    flush()
    expect(el.querySelector('input')).not.toBeNull()
    expect(exposed?.processing).toBe(false)
    el.querySelector('form')!.requestSubmit(el.querySelector('button'))
    expect(post).toHaveBeenCalledOnce()
    await (options?.onSuccess as (page: unknown) => Promise<void>)({})
    flush()
    expect(exposed?.processing).toBe(false)
  })
})