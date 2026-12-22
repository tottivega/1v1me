import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('../shared', import.meta.url)) },
  },
  server: {
    // Same origin as in production, so a phone on the local network works too.
    proxy: { '/api': { target: 'http://localhost:3001', ws: true } },
  },
})
