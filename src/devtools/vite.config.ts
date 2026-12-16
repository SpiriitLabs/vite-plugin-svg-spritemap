import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// The DevTools panel. Fixed file names: the devtools plugin serves these three files by name
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  logLevel: 'warn',
  plugins: [
    vue(),
  ],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, '..'),
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, '../../dist/devtools'),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        entryFileNames: 'panel.js',
        assetFileNames: 'panel[extname]',
      },
    },
  },
})
