import { Show } from 'solid-js'
import { usePage } from '../../../src'
import Layout from '../Layout'

export default function Home() {
  const page = usePage<{ message: string; flash?: { success?: string } }>()

  return (
    <>
      <h1>Home</h1>
      <p>{page.props.message}</p>
      <Show when={page.props.flash?.success}>{(message) => <p class="success">{message()}</p>}</Show>
      <p>Every visit swaps the component without a full reload. Check the network tab.</p>
    </>
  )
}

Home.layout = Layout
