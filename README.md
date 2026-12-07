# @nimgular/drift

The [Inertia.js](https://inertiajs.com) v3 client adapter for [SolidJS](https://www.solidjs.com) 2.

Built for Solid 2 only: it uses the async reactive graph, fine-grained stores and
`dynamic()` directly, with no Solid 1 compatibility layer. The Inertia protocol
(requests, headers, redirects, history, prefetching) is owned by
`@inertiajs/core`; `drift` only binds pages and UI to Solid.

## Requirements

- Solid 2: `solid-js ^2.0.4` and `@solidjs/web ^2.0.4`
- Inertia v3: `@inertiajs/core ^3.11.0`

## Install

```sh
pnpm add @nimgular/drift solid-js @solidjs/web @inertiajs/core
```

## Quick start

```tsx
// src/app.tsx
import { createInertiaApp } from '@nimgular/drift'

createInertiaApp({
  resolve: (name) => import(`./Pages/${name}.tsx`),
  title: (title) => `${title} · My App`,
})
```

Without a Vite plugin, this is all you need: `drift` reads the initial page
from `<script data-page="app" type="application/json">`, imports the page
component, mounts into `#app` and wires Inertia's progress bar.

If you want to control the mount:

```tsx
import { createInertiaApp } from '@nimgular/drift'
import { render } from '@solidjs/web'

createInertiaApp({
  id: 'app',
  resolve: (name) => import(`./Pages/${name}.tsx`),
  setup({ el, App, props }) {
    render(() => <App {...props} />, el)
  },
})
```

## Pages

A page is a normal Solid component. Props are reactive: read them inside JSX or
a computation, never destructure them.

```tsx
import { Link, usePage } from '@nimgular/drift'

export default function UsersShow(props: { user: { name: string } }) {
  const page = usePage<{ team: string }>()

  return (
    <main>
      <h1>{props.user.name} · {page.props.team}</h1>
      <Link href="/users" preserveScroll>Back</Link>
    </main>
  )
}
```

`usePage<T>()` returns the current page store: `props`, `url`, `component`,
`version` and the rest of Inertia v3's page metadata.

### Typing shared props

Inertia v3's extension point is `InertiaConfig`:

```ts
declare module '@inertiajs/core' {
  interface InertiaConfig {
    sharedPageProps: {
      auth: { user: { id: number; name: string } }
    }
  }
}
```

## Layouts

```tsx
export default function Dashboard() {
  return <h1>Dashboard</h1>
}

Dashboard.layout = [AppLayout, SidebarLayout]
```

Layouts are persistent by component identity: navigating between pages that
share a layout keeps its instance, state and scroll position. A layout may also
be a single component.

### Layout definitions and props

Named layouts are keyed by name and can carry their own props:

```tsx
Dashboard.layout = {
  app: { component: AppLayout, props: { title: 'Dashboard' } },
  sidebar: SidebarLayout,
}
```

`setLayoutProps('app', ...)` updates only the `app` entry; shared props
(`setLayoutProps({...})`) apply to every layout.

Use `setLayoutProps` from inside a page to update them without a visit:

```tsx
import { setLayoutProps } from '@nimgular/drift'

setLayoutProps({ title: 'Settings' })          // shared props
setLayoutProps('app', { theme: 'dark' })       // named layout props
```

`defaultLayout` in `createInertiaApp` is the fallback for pages without a
`layout`. `resetLayoutProps()` runs automatically on a non-preserving visit.

## Head

`<Head>` uses Solid 2's `useHead` and applies the `title` callback from
`createInertiaApp`:

```tsx
import { Head } from '@nimgular/drift'

<Head
  title="Users"
  tags={[
    { tag: 'meta', props: { name: 'description', content: 'All users' } },
    { tag: 'link', props: { rel: 'canonical', href: '/users' } },
  ]}
/>
```

There is no automatic `document.title` fallback: render `<Head>` where the
page wants a title. Tags are owned by the component and disappear on unmount.

## Deferred, WhenVisible and InfiniteScroll

```tsx
<Deferred data="stats" fallback={<p>Loading…</p>}>
  <Stats {...props.stats} />
</Deferred>

<WhenVisible data="activity" fallback={<p>Scroll to load</p>}>
  <Activity {...props.activity} />
</WhenVisible>

<InfiniteScroll data="posts" as="ul">
  <For each={props.posts?.data ?? []}>{(post) => <li>{post.title}</li>}</For>
</InfiniteScroll>
```

`Deferred` shows `fallback` until the prop exists and a `rescue` slot when the
server reports it in `rescuedProps`. Core re-requests every deferred prop on
**each visit** (reload and poll included); that is what feeds the
`reloading` slot. Do not put one on a polled page unless the poll asks for it
too (`only: ['message', 'stats']`). `WhenVisible` reloads the named props
when its sentinel enters the viewport. `InfiniteScroll` reads `scrollProps`,
triggers the next/previous page and lets core merge the result. It accepts
`startElement`/`endElement`/`itemsElement` selectors, `manual`/`manualAfter`,
`reverse`/`autoScroll`, `onlyNext`/`onlyPrevious`, `preserveUrl` and the
`previous`/`next`/`loading` slots.

## Hooks

```tsx
const poll = usePoll(5000, { only: ['stats'] }) // { start, stop, polling }
const prefetch = usePrefetch('/feed')           // { isPrefetched, isPrefetching, lastUpdatedAt, flush }
const [state, setState] = useRemember({ tab: 'inbox' }, 'tabs')
const message = useProp<string>('message')      // { value, loading, loaded }
```

`usePoll` wraps `router.poll`, `usePrefetch(target?, options?)`
inspects the prefetch cache **for that URL** (a `string` or a `() => string`;
omit it to inspect the current page), `useRemember` persists a value in
history state and `useProp` reads one prop with the refresh state core tracks
for deferred and live props.

`useRemember` remembers **one history entry**: Back/Forward restores the
value, while a new visit (or a reload) starts from `initialState`. Pass a
`key` when more than one value lives on the same page.

## `<Link>`

```tsx
<Link href="/users" prefetch="hover">Users</Link>
<Link href="/logout" method="post" as="button">Log out</Link>
<Link href="/search" data={{ q: query() }} preserveState>Search</Link>
```

Supported props: `href` (string or Wayfinder pair), `method`, `data`,
`headers`, `as`, `replace`, `preserveScroll`, `preserveState`, `preserveUrl`,
`only`, `except`, `reset`, `queryStringArrayFormat`, `viewTransition`,
`prefetch` (`true`, `hover`, `click`, `mount`), `cacheFor`, `cacheTags`, and the
`on*` visit callbacks.

GET links render an `<a>`; other methods render a `<button type="button">`
unless `as` overrides it. The element carries `data-loading` while a visit is
in flight.

## Forms

`useForm` is a fine-grained Solid store:

```tsx
import { Show } from 'solid-js'
import { useForm } from '@nimgular/drift'

export default function Subscribe() {
  const form = useForm({ name: '', email: '' })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        form.post('/subscribe')
      }}
    >
      <input value={form.data.name} onInput={(event) => form.setData('name', event.currentTarget.value)} />
      <Show when={form.errors.name}>{(error) => <p>{error()}</p>}</Show>

      <input value={form.data.email} onInput={(event) => form.setData('email', event.currentTarget.value)} />
      <button disabled={form.processing}>Send</button>
    </form>
  )
}
```

State: `data`, `errors`, `hasErrors`, `processing`, `progress`, `wasSuccessful`,
`recentlySuccessful`, `isDirty`.

Methods: `setData` (field, dotted path, partial object or updater), `setError`,
`clearErrors`, `reset`, `setDefaults`, `transform`, `submit`, `get`, `post`,
`put`, `patch`, `delete`, `cancel`, `getData`, `getFormData`.

`useForm(rememberKey, data)` also restores and remembers the form through
Inertia's history state.

### The `<Form>` component

```tsx
import { Show } from 'solid-js'
import { Form } from '@nimgular/drift'

<Form action="/subscribe" method="post" resetOnSuccess>
  {(form) => (
    <>
      <input name="email" />
      <Show when={form.errors.email}>{(error) => <p>{error()}</p>}</Show>
      <button type="submit" disabled={form.processing}>Send</button>
    </>
  )}
</Form>
```

`Form` reads native `FormData` from its element, so uncontrolled inputs work.
It supports `action`, `method`, `headers`, `errorBag`, `transform`, `options`,
`resetOnError`, `resetOnSuccess`, `setDefaultsOnSuccess`,
`disableWhileProcessing`, `cancelOnUnmount`, `onSubmitComplete` and the visit
callbacks. The slot receives the same state/methods as `useForm`.

Precognition is not implemented (it is Laravel-specific). `validate` and
`validator` throw a clear error instead of pretending to validate.

## `useHttp`

`useHttp` uses Inertia's HTTP client and does not navigate:

```tsx
const http = useHttp<{ name: string }, { ok: boolean }>('post', '/api', { name: 'Ada' })

await http.submit()   // uses the method and URL passed to useHttp
http.response         // decoded response
```

It exposes `data`, `errors`, `processing`, `progress`, `wasSuccessful`,
`recentlySuccessful`, `isDirty`, `response`, `setData`, `setError`,
`clearErrors`, `reset`, `setDefaults`, `transform`, `cancel`, `submit`,
`get`, `post`, `put`, `patch`, `delete`, `query`, `getData` and `getFormData`.
A `422` response populates `errors` and resolves with `undefined`, matching
`useForm`. Precognition, optimistic updates and all-errors are not implemented.
## Exports

- `createInertiaApp(options)`
- `App`, `Link`, `Head`, `Deferred`, `WhenVisible`, `InfiniteScroll`, `Form`
- `usePage`, `useForm`, `useHttp`, `useFormContext`, `usePoll`, `usePrefetch`,
  `useRemember`, `useProp`
- `pulseLive` (live props transport over pulse)
- `setLayoutProps`, `resetLayoutProps`, `useLayoutProps`
- `router`, `http`, `progress`, `config` (from `@inertiajs/core`)
- Types: `Page`, `PageProps`, `SharedPageProps`, `Errors`, `ErrorBag`,
  `Method`, `VisitOptions`, `Progress`, `InertiaLinkProps`, `InertiaForm`,
  `InertiaHttp`, `InertiaAppProps`, `InertiaComponent`, `InertiaLayout`,
  `ResolvedComponent`, `CreateInertiaAppOptions`, and the live/form/deferred
  prop types.

## Server side

`drift` is backend-agnostic: the protocol lives in `@inertiajs/core`, and the
adapter only binds pages to Solid. The Nimony server half lives in the sibling
`stratus` package (`stratus/http/inertia`): page object, headers, `409`,
`303`, partial reloads and the v3 metadata.

The server builds the page object with `jot`'s `%*` and serializes it once;
the JSON-strategy note (why not `JsonWriter`) and the exact contract are in
[docs/roadmap.md](docs/roadmap.md#server-side). The user-facing guide is
`stratus/docs/inertia.md`.

## Live props

`pulseLive` is the `@inertiajs/core` live transport over a pulse socket:

```tsx
import { createInertiaApp, pulseLive } from '@nimgular/drift'

createInertiaApp({
  resolve: (name) => import(`./Pages/${name}.tsx`),
  live: pulseLive('/live'),
})
```

It subscribes by channel, reconnects with backoff, resubscribes after a drop
and sends its own `sid` so the server can exclude the originating tab with
`toOthers`. The server half is `pulse/inertia` plus the `liveProps` metadata
from `stratus/http/inertia`. The full vertical slice is in
`stratus/examples/inertia/live`.

## Not included (yet)

SSR/hydration (Solid needs a JS runtime; the stack has no Node sidecar),
precognition (Laravel-specific), live presence/encrypted-private channels
(pulse roadmap), and the Inertia Vite plugin. See
[docs/roadmap.md](docs/roadmap.md) for the exact list.

## Playground

```sh
pnpm playground:server   # mock Inertia server on :13714
pnpm playground         # Vite on :5174
```

## Scripts

```sh
pnpm test        # unit tests (Vitest + jsdom)
pnpm test:types  # tsc --noEmit
pnpm build       # library build + declarations
```
