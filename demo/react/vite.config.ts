import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePluginSvgSpritemap(
      './../_fixtures/icons/*.svg',
      {
        prefix: 'icon-',
        types: './src/Icons.d.ts',
      },
    ),
  ],
})
