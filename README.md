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

## Exports

- `createInertiaApp(options)`
- `App`, `Link`, `usePage`, `useForm`
- `router`, `http`, `progress`, `config` (from `@inertiajs/core`)
- Types: `Page`, `PageProps`, `SharedPageProps`, `Errors`, `ErrorBag`,
  `Method`, `VisitOptions`, `Progress`, `InertiaLinkProps`, `InertiaForm`,
  `InertiaAppProps`, `InertiaComponent`, `InertiaLayout`, `ResolvedComponent`,
  `CreateInertiaAppOptions`.

## Server side

`drift` is backend-agnostic: the protocol lives in `@inertiajs/core`, and the
adapter only binds pages to Solid. The Nimony server half lives in the sibling
`stratus` package (`stratus/http/inertia`): page object, headers, `409`,
`303`, partial reloads and the v3 metadata.

The server builds the page object with `jot`'s `%*` and serializes it once;
the JSON-strategy note (why not `JsonWriter`) and the exact contract are in
[docs/roadmap.md](docs/roadmap.md#server-side). The user-facing guide is
`stratus/docs/inertia.md`.

## Not included (yet)

Client-side only for now: SSR/hydration, deferred and optional props,
live props, infinite scroll, `WhenVisible`, polling, precognition, the
`<Form>` component and the Inertia Vite plugin. The page store already
reconciles any metadata `@inertiajs/core` delivers, so these can be added
without changing the public API. See [docs/roadmap.md](docs/roadmap.md) for
the full list and where each piece plugs in.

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
