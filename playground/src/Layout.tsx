import type { JSX } from '@solidjs/web'
import { Link } from '../../src'

export default function Layout(props: { children?: JSX.Element }) {
  return (
    <div class="shell">
      <header>
        <strong>drift</strong>
        <nav>
          <Link href="/">Home</Link>
          <Link href="/about">About</Link>
          <Link href="/form">Form</Link>
        </nav>
      </header>
      <main>{props.children}</main>
    </div>
  )
}
