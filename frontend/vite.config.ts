import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'AtmosAlert',
        short_name: 'AtmosAlert',
        lang: 'es',
        display: 'standalone',
        background_color: '#F5F8FB',
        theme_color: '#0B6E85',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
  server: {
    proxy: { '/api': 'http://localhost:5080' },
  },
})
