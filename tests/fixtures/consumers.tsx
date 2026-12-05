import { createInertiaApp, Link, useForm, usePage } from '../../src'

declare module '@inertiajs/core' {
  interface InertiaConfig {
    sharedPageProps: { auth: { user: { id: number; name: string } } }
  }
}

export function Page() {
  const page = usePage<{ user: { name: string } }>()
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

  return (
    <Link href="/about" preserveScroll prefetch="hover">
      {name} {authName} {form.processing ? 'saving' : 'idle'}
    </Link>
  )
}

export async function boot() {
  await createInertiaApp({
    id: 'app',
    resolve: async () => Page,
    title: (title) => `${title} · drift`,
  })
}
