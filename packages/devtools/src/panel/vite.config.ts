import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// The DevTools panel. Fixed file names: `createPanel()` serves these three files by name
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  logLevel: 'warn',
  plugins: [
    vue(),
  ],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, '../../../plugin/src'),
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, '../../dist/panel'),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    // Vite 7 only reads `rollupOptions`, Vite 8 aliases it to `rolldownOptions`
    rollupOptions: {
      output: {
        entryFileNames: 'panel.js',
        assetFileNames: 'panel[extname]',
      },
    },
  },
})
