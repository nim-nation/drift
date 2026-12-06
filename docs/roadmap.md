# Roadmap

## Client features (Inertia v3)

| Feature | Status |
|---|---|
| Initial page, visits, history, version handshake | yes (`@inertiajs/core`) |
| Partial reloads, merge/prepend/deep merge, once | yes (core + `usePage`) |
| Deferred props | `Deferred` helper; core loads them |
| Optional props | yes (core) |
| Live props | `pulseLive` over pulse; public/private channels |
| Infinite scroll | `InfiniteScroll` over core `useInfiniteScroll` |
| `WhenVisible` | yes |
| Polling | `usePoll` |
| Prefetch inspection | `usePrefetch`; `<Link>` prefetches |
| Head management | `Head` over Solid 2 `useHead` |
| `<Form>` | yes, without precognition |
| `useHttp` | yes, without precognition |
| `useRemember` / `useProp` | yes |
| Layout props / named layouts | `setLayoutProps`, `useLayoutProps`; `layout` definitions and `defaultLayout` |
| Precognition | not implemented: Laravel-specific, no Nimony endpoint |
| SSR / hydration | not implemented: Solid needs a JS runtime; the stack has no Node sidecar |
| Inertia Vite plugin | not implemented; manual setup works |
| Function layout resolvers | not supported directly; `defaultLayout` and layout definitions cover the common cases |

## Server side

`stratus/http/inertia` speaks the v3 page object and headers. The current
surface includes:

- shared props filtered on partials, `sharedAlways`, `sharedProps` metadata;
- `always` that survives `only` and `except`;
- once props with `key`/`fresh`, metadata retained when the client skips one;
- deferred/optional merge and once metadata, `X-Inertia-Reset`, scroll merge
  intent;
- `scrollProps`, `liveProps`, error bags, prefetch detection;
- history flags and `$bigint` serialization;
- dot-notation props and nested partial paths;
- middleware normalization for 303, external/fragment redirects, empty 200
  and the version header.

`helm/inertia` fills flash, validation errors and history flags from a helm
session. `pulse/inertia` owns live channels and envelopes; `pulse/stratus`
owns the socket.

The JSON strategy is unchanged: props are built once with `JsonBuilder`, the
page object is one `%*` literal, and the result is serialized once. Dot paths
and big integers trigger one extra traversal. If a profile ever shows it, the
internal assembly can switch to `JsonWriter` without changing the public API.

## Quality

- Playwright E2E is a high-priority next step. For now the browser flow is
  exercised manually with the in-app browser: live props, two tabs, forms,
  session flash, fragment redirects.
- Add a CI browser smoke test once the suite is stable enough not to become
  the bottleneck.
- Keep `tests/test_inertia_*`, `helm/tests/test_inertia.nim`,
  `pulse/tests/tinertia*.nim` and `examples/inertia/*` in sync.