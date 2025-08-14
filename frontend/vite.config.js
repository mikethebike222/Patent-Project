import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/login': 'http://localhost:8081',
      '/register': 'http://localhost:8081',
      '/logout': 'http://localhost:8081',
      '/user': 'http://localhost:8081',
      '/search': 'http://localhost:8081',
      '/health': 'http://localhost:8081',
      '/stats': 'http://localhost:8081'
    }
  }
})
