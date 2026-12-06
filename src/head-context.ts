import type { Page } from '@inertiajs/core'
import { createContext } from 'solid-js'

/** Applies the `title` callback from createInertiaApp to a Head title. */
export type HeadTitleCallback = (title: string, page: Page) => string

const HeadContext = createContext<HeadTitleCallback>((title) => title)

export default HeadContext