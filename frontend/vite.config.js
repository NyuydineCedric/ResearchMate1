import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Python API listens on 127.0.0.1:8000. In development Vite proxies /api to it,
// so the React app can use same-origin relative URLs everywhere.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
  },
})
