# Roadmap

What the MVP leaves out on purpose, and where each piece plugs in when it lands.
Nothing here requires changing the public API: the page store already reconciles
any metadata `@inertiajs/core` delivers, and the page subtree already runs under
Solid 2 boundaries (`Errored`, and `Loading` when async props arrive).

## Client features (Inertia v3)

| Feature | Why it is out | Where it plugs in |
| - | - | - |
| SSR / hydration | MVP is client-side only | `createInertiaApp` branches to `hydrate()` from `@solidjs/web`; needs a server entry and the Inertia Vite plugin |
| Deferred props | Explicitly out of scope | Data already lands through `swapComponent` + `reconcile`; add a `<Deferred>` helper and render missing props under `<Loading>` |
| Optional props | Same as deferred | Same: request with `only`, render a fallback while absent |
| Live props | Explicitly out of scope | `@inertiajs/core` owns the broadcast transport; the page updates through the same swap path |
| Infinite scroll | Not core MVP | Port `@inertiajs/core`'s `useInfiniteScroll` into an `<InfiniteScroll>` component |
| `WhenVisible` | Not core MVP | IntersectionObserver + `router.reload({ only })` |
| Polling (`usePoll`) | Not core MVP | Thin wrapper over `router.poll` |
| `usePrefetch` | `<Link>` already prefetches | Expose `router.prefetch`/`flush` with the same cache options |
| Head management | Title callback only | `@solidjs/web` ships `useHead`; add `<Head>` / `<Title>` and feed the same title callback |
| Precognition | Out of MVP | `useForm` gains `validate`, `touch`, `valid`, `invalid` on top of `laravel-precognition` |
| `<Form>` component | `useForm` covers forms | Declarative form wrapper with slot props, built on `@inertiajs/core`'s form helpers |
| `useRemember` | `useForm` has remember keys | Standalone `router.remember`/`restore` helper |
| `useHttp` | Not core MVP | Wrapper over Inertia's built-in HTTP client |
| Inertia Vite plugin (`./vite`) | Manual setup works | Export a `FrameworkConfig` for `@inertiajs/vite` |

## Server side

- **Nimony module in `stratus/` (landed)**: `stratus/http/inertia` is the other
  half of the protocol: page object, `X-Inertia` headers, `409` asset-version and
  location responses, `303` after a non-GET, partial reloads, validation errors
  and flash, and the v3 metadata for deferred, merge, prepend, deep-merge and
  once props. Live props are out: they need a websocket transport the stack does
  not have. `drift` needs no change; it already renders whatever
  `@inertiajs/core` delivers.

### The contract, from the client's side

`drift` reads the initial page from
`<script data-page="app" type="application/json">`, and the server returns the
same object as JSON on `X-Inertia` visits. The shapes the adapter relies on are
the ones `@inertiajs/core` already owns: `component`, `props` (with `errors`),
`url`, `version`, `flash`, `rescuedProps`, `rememberedState`, and the
metadata keys the core reconciles (`deferredProps`, `mergeProps`,
`prependProps`, `deepMergeProps`, `matchPropsOn`, `onceProps`).

### JSON on the server: %* plus one serialization

The server builds the page object with jot's `%*` over a `JsonBuilder` for the
props, then serializes once with `$`. jot also offers `JsonWriter` (direct
text, no DOM), which is one pass instead of one tree plus one walk. The tree
was chosen because the document shape is fixed and declarative, the props are
built once (a deferred writer does not run when the client did not ask for it),
and the extra O(payload) walk is noise next to the DB or the render. If it ever
shows up in a profile, the server switches its internal assembly to
`JsonWriter` without touching the public API: the client sees the same JSON
either way.

## Quality

- Browser E2E over the playground (real clicks, history, back/forward).
- Integration tests against a real Inertia server instead of unit mocks.
- CI for `test`, `test:types` and `build`.
- Publish `@nimgular/drift` to npm.
