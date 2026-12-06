import type { VisitOptions } from '@inertiajs/core'
import { router } from '@inertiajs/core'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import useForm from '../../src/form/use-form'
import { createHost } from '../helpers'

const host = createHost()
const mount = host.mount

afterEach(() => {
  host.cleanup()
  vi.restoreAllMocks()
})

describe('useForm', () => {
  it('tracks data, dirty state and resets to defaults', () => {
    function Harness() {
      const form = useForm({ name: '', nested: { email: '' } })
      return (
        <div>
          <span id="name">{form.data.name}</span>
          <span id="email">{form.data.nested.email}</span>
          <span id="dirty">{String(form.isDirty)}</span>
          <button onClick={() => form.setData('name', 'Ada')}>set</button>
          <button onClick={() => form.setData('nested.email', 'ada@example.com')}>set-nested</button>
          <button onClick={() => form.reset()}>reset</button>
        </div>
      )
    }

    const el = mount(() => <Harness />)
    expect(el.querySelector('#name')!.textContent).toBe('')
    expect(el.querySelector('#dirty')!.textContent).toBe('false')

    el.querySelectorAll('button')[0].click()
    flush()
    expect(el.querySelector('#name')!.textContent).toBe('Ada')
    expect(el.querySelector('#dirty')!.textContent).toBe('true')

    el.querySelectorAll('button')[1].click()
    flush()
    expect(el.querySelector('#email')!.textContent).toBe('ada@example.com')

    el.querySelectorAll('button')[2].click()
    flush()
    expect(el.querySelector('#name')!.textContent).toBe('')
    expect(el.querySelector('#email')!.textContent).toBe('')
    expect(el.querySelector('#dirty')!.textContent).toBe('false')
  })

  it('submits through the router and reflects the visit lifecycle', () => {
    let options: VisitOptions | undefined
    let sent: unknown
    vi.spyOn(router, 'post').mockImplementation((_url, data, visitOptions) => {
      sent = data
      options = visitOptions
    })

    function Harness() {
      const form = useForm({ name: 'Ada' })
      return (
        <div>
          <span id="errors">{form.errors.name ?? ''}</span>
          <span id="processing">{String(form.processing)}</span>
          <span id="success">{String(form.wasSuccessful)}</span>
          <button onClick={() => form.post('/users')}>submit</button>
        </div>
      )
    }

    const el = mount(() => <Harness />)
    el.querySelector('button')!.click()

    expect(sent).toEqual({ name: 'Ada' })

    options!.onStart!({} as never)
    flush()
    expect(el.querySelector('#processing')!.textContent).toBe('true')

    options!.onError!({ name: 'Required' } as never)
    flush()
    expect(el.querySelector('#errors')!.textContent).toBe('Required')

    options!.onSuccess!({} as never)
    flush()
    expect(el.querySelector('#success')!.textContent).toBe('true')
    expect(el.querySelector('#errors')!.textContent).toBe('')

    options!.onFinish!({} as never)
    flush()
    expect(el.querySelector('#processing')!.textContent).toBe('false')
  })

  it('applies transform before submitting', () => {
    let sent: unknown
    vi.spyOn(router, 'patch').mockImplementation((_url, data) => {
      sent = data
    })

    function Harness() {
      const form = useForm({ first: 'Ada', last: 'Lovelace' })
      return (
        <button
          onClick={() =>
            form
              .transform((data) => ({ fullName: `${data.first} ${data.last}` }))
              .patch('/profile')
          }
        >
          submit
        </button>
      )
    }

    const el = mount(() => <Harness />)
    el.querySelector('button')!.click()

    expect(sent).toEqual({ fullName: 'Ada Lovelace' })
  })
})
