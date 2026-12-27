import { defineConfig } from 'vite'
// base './' lets the built game run from any sub-folder; stable names mean an update only replaces game.js
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1500, target: 'es2022', rollupOptions: { output: { entryFileNames: 'assets/game.js', chunkFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]', codeSplitting: false } } } })
