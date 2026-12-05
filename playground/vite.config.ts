import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'playground',
  plugins: [solid()],
  server: {
    port: 5174,
    proxy: {
      // Everything that is not a Vite asset belongs to the mock Inertia server.
      '^/(?!src|@|node_modules)': {
        target: 'http://localhost:13714',
        changeOrigin: true,
      },
    },
  },
})
