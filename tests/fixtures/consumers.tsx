import {
  createInertiaApp,
  Deferred,
  Form,
  Head,
  InfiniteScroll,
  Link,
  pulseLive,
  resetLayoutProps,
  setLayoutProps,
  useFormContext,
  useLayoutProps,
  useForm,
  useHttp,
  usePage,
  usePoll,
  usePrefetch,
  useProp,
  useRemember,
  WhenVisible,
} from '../../src'

declare module '@inertiajs/core' {
  interface InertiaConfig {
    sharedPageProps: { auth: { user: { id: number; name: string } } }
  }
}

export function Page() {
  const page = usePage<{ user: { name: string }; feed: string[] }>()
  const name: string = page.props.user.name
  const authName: string = page.props.auth.user.name

  const form = useForm({ name: '', tags: [] as string[] })
  form.setData('name', 'Ada')
  form.setData('tags', ['math'])
  form.setData((current) => ({ ...current, name: current.name.trim() }))
  form.setError('name', 'Required')
  form.clearErrors('name')
  form.post('/users', { preserveScroll: true })
  form.delete('/users/1')

  const layoutProps = useLayoutProps()
  const poll = usePoll(1000)
  const prefetch = usePrefetch('/feed', { preserveScroll: true })
  const [remembered, setRemembered] = useRemember({ tab: 'inbox' })
  const prop = useProp<{ name: string }>('user')
  const http = useHttp<{ name: string }, { ok: boolean }>('post', '/api', { name: 'Ada' })
  setLayoutProps({ title: 'Users' })
  setLayoutProps('app', { theme: 'dark' })

  return (
    <Form action="/users" method="post">
      <FormSlot />
      <Head title="Users" tags={[{ tag: 'meta', props: { name: 'description', content: 'Users' } }]} />

      <Link href="/about" preserveScroll prefetch="hover">
        {name} {authName} {prop.value?.name} {poll.polling() ? 'polling' : 'idle'}
        {String(Boolean(layoutProps.shared))}
      </Link>

      <Deferred data="feed" fallback={<p>Loading feed…</p>}>
        <ul>{page.props.feed}</ul>
      </Deferred>

      <WhenVisible data="feed" fallback={<p>Scroll to load</p>}>
        <p>{page.props.feed?.length ?? 0} items</p>
      </WhenVisible>

      <InfiniteScroll data="feed" as="ul">
        <li>{remembered().tab}</li>
      </InfiniteScroll>

      <button type="button" onClick={() => http.post('/api')} disabled={form.processing}>
        {prefetch.isPrefetched() ? 'cached' : 'save'}
      </button>
    </Form>
  )
}

function FormSlot() {
  const form = useFormContext()
  return <span>{String(Boolean(form?.processing))}</span>
}

export async function boot() {
  await createInertiaApp({
    id: 'app',
    resolve: async () => Page,
    title: (title) => `${title} · drift`,
    live: pulseLive('/live'),
    layout: () => Page,
  })
  resetLayoutProps()
}