import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Same origin in dev: /api is proxied to Flask (API.md §7). Port 5001 because macOS
// ControlCenter (AirPlay Receiver) holds 5000.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:5001' } },
})
