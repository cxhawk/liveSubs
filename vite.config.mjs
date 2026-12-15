import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: './',
  plugins: [vue()],
  server: {
    watch: { ignored: ['**/dist_electron/**'] }
  },
  build: {
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        projection: fileURLToPath(new URL('./projection.html', import.meta.url))
      }
    }
  }
})
