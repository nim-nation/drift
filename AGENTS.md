# drift — agent notes

- Client-side Inertia v3 adapter for Solid 2. It never implements the Inertia
  protocol: `@inertiajs/core` owns requests, headers, history and prefetching.
- Solid 2 only. Peer deps are `solid-js ^2.0.4` and `@solidjs/web ^2.0.4`.
  There is no Solid 1 compatibility path, and there should not be one.
- Solid 2 moved things: stores (`createStore`, `reconcile`, `snapshot`, `deep`,
  `merge`, `omit`) come from `solid-js`, not `solid-js/store`; DOM rendering
  (`render`, `dynamic`) comes from `@solidjs/web`. `mergeProps`/`splitProps`
  no longer exist.
- The page object lives in a `createStore` and is written with `reconcile`.
  Do not replace the store or re-run page components to update props.
- Page and layout components are stable `dynamic()` sources. A non-preserving
  visit remounts through the keyed `<Show>`; layouts stay by identity.
- Components in this repo are functions returning elements: no
  `createComponent` wrapper is needed.
- Async work is scheduled, not synchronous: tests assert DOM updates after
  `flush()` from `solid-js`.
- Forms use `useForm` (store-based). `<Form>` is the declarative wrapper over
  it; it reads native `FormData`, supports slots and reset-on-error/success,
  and has no precognition (the methods throw a clear error). `useHttp` is the
  non-navigating HTTP client variant, also without precognition.
- `Head` is built on Solid 2's `useHead`; the title callback comes from
  `createInertiaApp({ title })` through `HeadContext`. There is no automatic
  `document.title` fallback: a page that wants a title renders `<Head>`.
- `pulseLive` is the live transport. It routes envelopes by `__inertia.channel`
  (the pulse envelope includes it), reconnects with backoff and resubscribes.
- `InfiniteScroll`, `Deferred`, `WhenVisible`, `usePoll`, `usePrefetch`,
  `useRemember` and `useProp` are thin layers over `@inertiajs/core`.
  `usePrefetch(target?, options?)` inspects the cache of **that** URL (a string
  or a getter); no argument means "the current page" only for compatibility.
  `useRemember` is per history entry: Back/Forward restores it, a new visit
  does not, so always pass a key when a page remembers more than one value.
- Solid 2 has no `onMount`. Use `createEffect(compute, effect)` for setup and
  keep `onCleanup` at component level, or in the compute owner.
- Keep `README.md`'s API section and `tests/fixtures/consumers.tsx` in sync
  with the public exports.
