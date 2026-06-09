import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          primevue: ['primevue'],
          tanstack: ['@tanstack/vue-table', '@tanstack/vue-virtual', '@tanstack/match-sorter-utils'],
          vue: ['vue'],
        },
      },
    },
  },
})
