import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The frontend never hardcodes the API host: every request goes to /api on the
// same origin and Vite proxies it to the Express server. This keeps the app
// working in dev, behind the preview proxy, and in production behind Nginx.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Sandbox/preview hosts change per session.
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/uploads': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
});
