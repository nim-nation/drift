import type { Page } from '@inertiajs/core'
import { createContext } from 'solid-js'

/**
 * The current Inertia page. Created without a default value on purpose:
 * reading it outside the app throws instead of silently returning undefined.
 */
const PageContext = createContext<Page>()

export default PageContext
