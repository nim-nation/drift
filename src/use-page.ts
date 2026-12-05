import type { Page, SharedPageProps } from '@inertiajs/core'
import { useContext } from 'solid-js'
import PageContext from './page-context'

/**
 * The current page as a fine-grained store. Read `page.props.user.name`
 * inside JSX (or any reactive computation); do not destructure it.
 */
export default function usePage<TProps extends object = {}>(): Page<TProps & SharedPageProps> {
  return useContext(PageContext) as Page<TProps & SharedPageProps>
}
