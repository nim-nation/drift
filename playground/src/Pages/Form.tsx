import { Show } from 'solid-js'
import { useForm } from '../../../src'
import Layout from '../Layout'

export default function FormPage() {
  const form = useForm({ name: '', email: '' })

  return (
    <>
      <h1>Form</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          form.post('/subscribe')
        }}
      >
        <label>
          Name
          <input value={form.data.name} onInput={(event) => form.setData('name', event.currentTarget.value)} />
        </label>
        <Show when={form.errors.name}>{(error) => <p class="error">{error()}</p>}</Show>

        <label>
          Email
          <input value={form.data.email} onInput={(event) => form.setData('email', event.currentTarget.value)} />
        </label>
        <Show when={form.errors.email}>{(error) => <p class="error">{error()}</p>}</Show>

        <button type="submit" disabled={form.processing}>
          {form.processing ? 'Sending...' : 'Subscribe'}
        </button>
        <Show when={form.recentlySuccessful}>
          <p class="success">Saved.</p>
        </Show>
      </form>
    </>
  )
}

FormPage.layout = Layout
