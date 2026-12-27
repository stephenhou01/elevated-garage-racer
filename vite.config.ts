import { defineConfig } from 'vite'
export default defineConfig({
  // DRACOLoader resolves the public decoder path at runtime. Prevent Vite
  // from also bundling both sets of Three's unused default URLs.
  plugins: [
    {
      name: 'public-draco',
      enforce: 'pre',
      apply: 'build',
      transform(code, id) {
        if (!id.endsWith('/loaders/DRACOLoader.js')) return
        return code.replace(
          /new URL\(\s*'\.\.\/libs\/draco\/(?:gltf\/)?([\w.]+)'\s*,\s*import.meta.url\s*\)\.toString\(\)/g,
          "'./draco/$1'",
        )
      },
    },
  ],
  base: './',
  // Preserve the inline game-touch.css contract verbatim in release HTML.
  build: { cssMinify: false, chunkSizeWarningLimit: 950 },
})
