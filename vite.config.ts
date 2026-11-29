import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
  build: {
    modulePreload: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('socket.io-parser') || id.includes('engine.io-parser')) return 'io-parser'
          if (id.includes('node_modules/socket.io-client') || id.includes('node_modules/engine.io-client')) {
            return 'realtime'
          }
          if (id.includes('@mswjs/socket.io-binding')) return 'socket'
          if (id.includes('node_modules/axios')) return 'axios'
          if (id.includes('node_modules/sonner')) return 'sonner'
          if (id.includes('node_modules/@tanstack')) return 'data'
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'react'
          }
          return undefined
        },
      },
    },
  },
})
