import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { describe, expect, it } from 'vitest'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'

// A backend (WordPress, Laravel…) serves the page and loads the scripts from the
// dev server, which `server.origin` names. Vite puts it on its own asset urls in a
// stylesheet, and leaves a string written in a script alone (#140)
describe('server.origin', () => {
  it('puts the origin on the route in a stylesheet, never in a script', async () => {
    const stylesPath = getPath('./fixtures/basic/styles/spritemap-origin.css')
    const server = await createServer({
      configFile: false,
      root: getPath('./fixtures/basic'),
      base: '/build/',
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      server: { port: 0, origin: 'http://localhost:5173' },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/svg/*.svg'), {
          styles: { filename: stylesPath, lang: 'css' },
        }),
      ],
    })

    try {
      await server.listen()
      const client = server.environments.client

      // the generated stylesheet writes the raw route, as the mixins do
      expect(await readFile(stylesPath, 'utf8')).toContain(`url('/__spritemap#sprite-vite-view')`)
      const css = (await client.transformRequest('/styles/spritemap-origin.css?direct'))?.code
      expect(css).toMatch(/url\('http:\/\/localhost:5173\/build\/__spritemap__[a-f0-9]+#sprite-vite-view'\)/)

      // an import specifier stays a path, an origin would have the browser fetch
      // it as a module, and the url it resolves to carries the origin as a value
      const script = (await client.transformRequest('/import-spritemap.js'))?.code
      expect(script).toContain('import spritemap from "/build/@vite-plugin-svg-spritemap/url/__spritemap"')
      const url = (await client.transformRequest('/@vite-plugin-svg-spritemap/url/__spritemap'))?.code
      expect(url).toMatch(/^export default "http:\/\/localhost:5173\/build\/__spritemap__[a-f0-9]+"/)
    }
    finally {
      await server.close()
    }
  })
})
