import { defineConfig } from 'vite'
// base './' lets the built game run from any sub-folder (GitHub Pages, itch.io, a plain file server)
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500, target: 'es2022' } })
