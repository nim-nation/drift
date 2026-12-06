import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: 'index',
    },
    rollupOptions: {
      external: (id) => /^(solid-js|@solidjs\/web|@inertiajs\/core|es-toolkit)(\/|$)/.test(id),
    },
    sourcemap: true,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Threads are lighter than forks on this host.
    pool: 'threads',
  },
})
