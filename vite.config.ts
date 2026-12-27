import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // Preserve the inline game-touch.css contract verbatim in release HTML.
  build: { cssMinify: false, chunkSizeWarningLimit: 950 },
})
