import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          primevue: ['primevue'],
          tanstack: ['@tanstack/vue-table', '@tanstack/vue-virtual'],
          vue: ['vue'],
        },
      },
    },
  },
})
