import { resolve } from 'node:path'
import { defineConfig } from 'tsdown'
import { build } from 'vite'

export default defineConfig({
  entry: ['src/index.ts'],
  // The panel is a Vue app of its own, built after tsdown has emptied `dist/`
  async onSuccess() {
    await build({
      configFile: resolve(import.meta.dirname, 'src/panel/vite.config.ts'),
    })
  },
})
