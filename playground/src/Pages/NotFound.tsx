import { Link } from '../../../src'
import Layout from '../Layout'

export default function NotFound() {
  return (
    <>
      <h1>404</h1>
      <p>No page here. <Link href="/">Go home</Link></p>
    </>
  )
}

NotFound.layout = Layout
