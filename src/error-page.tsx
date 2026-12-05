import type { JSX } from '@solidjs/web'

export interface ErrorPageProps {
  error: unknown
  reset: () => void
}

/** Default fallback rendered by the page error boundary. */
export default function ErrorPage(props: ErrorPageProps): JSX.Element {
  const message = () => (props.error instanceof Error ? props.error.message : String(props.error))

  return (
    <main class="drift-error">
      <h1>Something went wrong</h1>
      <p>{message()}</p>
      <button type="button" onClick={() => props.reset()}>
        Retry
      </button>
    </main>
  )
}
