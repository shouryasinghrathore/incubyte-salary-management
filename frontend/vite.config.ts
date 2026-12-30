import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), 'API_PROXY_TARGET')
  const proxy = {
    '^/api(?:/|$)': {
      target: API_PROXY_TARGET || 'http://127.0.0.1:3000',
      rewrite: (path: string) => path.replace(/^\/api/, ''),
      changeOrigin: true,
    },
  }

  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
    build: {
      rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom/client'] } } },
    },
    test: { environment: 'jsdom' },
  }
})
