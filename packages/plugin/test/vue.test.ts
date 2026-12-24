import type { PluginOption, ResolvedConfig, Rollup } from 'vite'
import type { SVGManager } from '../src/core/svgManager'
import type { Shared, SvgMapObject, UserOptions } from '../src/types'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright'
import { build, createLogger } from 'vite'
import { describe, expect, it, vi } from 'vitest'
import { logMessage } from '../src/helpers/log'
import { createOptions } from '../src/helpers/options'
import VitePluginSvgSpritemap from '../src/index'
import VuePlugin from '../src/plugins/vue'
import { getPath } from './helpers/path'
import { startDevServer } from './helpers/server'

// The dev cache-busting hash tracks the fixtures' content, so keep the literal
// value out of assertions while still requiring that a hash is present.
function normalizeHash(html: string) {
  return html.replace(/(__spritemap)__[\w-]+/g, '$1__HASH')
}

async function createVueServer(port: number, options: UserOptions | undefined = undefined, nestVuePlugin = false) {
  const browser = await chromium.launch()
  const { server, url } = await startDevServer({
    root: getPath('./fixtures/vue'),
    cacheDir: getPath(`./fixtures/vue/node_modules/.vite-${port}`),
    server: {
      port,
      watch: {
        ignored: [
          getPath('./fixtures/vue/dist'),
        ],
      },
    },
    plugins: [
      // A nested array is a normal shape (presets, conditional plugin lists),
      // and `vite:vue` must still be found inside one.
      nestVuePlugin
        ? [
            vue(),
          ]
        : vue(),
      VitePluginSvgSpritemap(getPath('./fixtures/vue/svg/*.svg'), options),
    ],
  })
  const page = await browser.newPage()

  return { server, page, browser, baseUrl: url }
}

describe('vue components', { timeout: 60000 }, () => {
  it('has components', async () => {
    const { page, server, browser, baseUrl } = await createVueServer(3001)

    await page.goto(baseUrl, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('#app svg', { timeout: 55000 })

    const result = await page.content()
    expect(normalizeHash(result)).toMatchSnapshot()

    await server.close()
    await browser.close()
  })

  it('detects vue when it is nested inside a plugin array', async () => {
    const { page, server, browser, baseUrl } = await createVueServer(3005, undefined, true)

    await page.goto(baseUrl, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('#app svg', { timeout: 15000 })
    const result = await page.content()

    await server.close()
    await browser.close()

    expect(normalizeHash(result)).toContain('<use xlink:href="/__spritemap__HASH#sprite-spiriit">')
  })

  it('uses href with an xlink:href fallback on ?use component when output.hrefAttribute is "both"', async () => {
    const { page, server, browser, baseUrl } = await createVueServer(3003, {
      output: {
        hrefAttribute: 'both',
      },
    })

    await page.goto(baseUrl, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('#app svg', { timeout: 55000 })
    const result = await page.content()

    await server.close()
    await browser.close()

    expect(normalizeHash(result)).toContain('<use href="/__spritemap__HASH#sprite-spiriit" xlink:href="/__spritemap__HASH#sprite-spiriit">')
  })

  it('uses only href on ?use component when output.hrefAttribute is "href"', async () => {
    const { page, server, browser, baseUrl } = await createVueServer(3004, {
      output: {
        hrefAttribute: 'href',
      },
    })

    await page.goto(baseUrl, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('#app svg', { timeout: 55000 })
    const result = await page.content()

    await server.close()
    await browser.close()

    expect(normalizeHash(result)).toContain('<use href="/__spritemap__HASH#sprite-spiriit">')
    expect(result).not.toContain('xlink:href')
  })

  it('test with warn', async () => {
    const spy = vi.spyOn(console, 'warn')

    const { page, server, browser, baseUrl } = await createVueServer(3002, {
      output: {
        view: false,
      },
    })

    await page.goto(baseUrl, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForSelector('#app svg', { timeout: 55000 })
    const result = await page.content()
    expect(normalizeHash(result)).toMatchSnapshot()

    await server.close()
    await browser.close()

    // both imports are transformed concurrently, so the warnings arrive in either order
    const calls = spy.mock.calls.map(call => call.join(' ')).sort()
    expect(calls).toStrictEqual(['spiriit', 'vite'].map(id =>
      logMessage(`You need to enable the output.view and the output.use option to load ${getPath('./fixtures/vue/svg/')}/${id}.svg?view as component with the ?view query.`),
    ))
  })
})

describe('vue detection', { timeout: 30000 }, () => {
  // Vite flattens plugin arrays to any depth and awaits promises
  it.each<[string, () => PluginOption]>([
    [
      'at the top level',
      () => vue(),
    ],
    [
      'three arrays deep in plugins',
      () => [
        [
          [
            vue(),
          ],
        ],
      ],
    ],
    [
      'behind a promise',
      () => Promise.resolve(vue()),
    ],
    [
      'an array behind a promise',
      () => Promise.resolve([
        vue(),
      ]),
    ],
  ])('loads ?use and ?view with vite:vue %s', async (_name, vuePlugin) => {
    const result = await build({
      configFile: false,
      logLevel: 'silent',
      root: getPath('./fixtures/vue'),
      build: {
        write: false,
        minify: false,
      },
      plugins: [
        vuePlugin(),
        VitePluginSvgSpritemap(getPath('./fixtures/vue/svg/*.svg'), {
          styles: false,
          types: false,
        }),
      ],
    }) as Rollup.RollupOutput

    const code = result.output
      .filter(file => file.type === 'chunk')
      .map(chunk => chunk.code)
      .join('\n')
    const spritemap = result.output.find(file => /spritemap\.[a-f0-9]+\.svg$/.test(file.fileName))!

    expect(code).toContain(`"/${spritemap.fileName}#sprite-spiriit"`)
    expect(code).toContain(`"/${spritemap.fileName}#sprite-spiriit-view"`)
  })
})

describe('vue plugin unit', () => {
  const iconPath = getPath('./fixtures/vue/svg/spiriit.svg')

  function svgObject(overrides: Partial<SvgMapObject> = {}): SvgMapObject {
    return {
      id: 'spiriit',
      filePath: iconPath,
      width: 24,
      height: 24,
      viewBox: [0, 0, 24, 24],
      source: '<svg/>',
      ...overrides,
    }
  }

  function createPlugin(input: { svgs?: Map<string, SvgMapObject>, command?: 'serve' | 'build', origin?: string, vue?: boolean } = {}) {
    const { options } = createOptions()
    const svgManager = input.svgs
      ? {
          iconFor: (path: string) => input.svgs?.get(path),
          hash: 'testhash',
        } as unknown as SVGManager
      : null
    const shared: Shared = {
      options,
      svgManager,
      routeUrl: '/__spritemap',
      routeUrlBase: '/__spritemap',
      instances: [],
      routeNames: [],
    }
    const plugin = VuePlugin(shared) as any
    plugin.configResolved({
      command: input.command ?? 'serve',
      logger: createLogger('silent'),
      server: { origin: input.origin },
      plugins: input.vue === false
        ? []
        : [
            { name: 'vite:vue' },
          ],
    } as unknown as ResolvedConfig)
    return plugin
  }

  it('loads nothing when the resolved config has no vite:vue', async () => {
    const plugin = createPlugin({
      svgs: new Map([
        [
          iconPath,
          svgObject(),
        ],
      ]),
      vue: false,
    })
    await expect(plugin.load.handler(`${iconPath}?use`)).resolves.toBeUndefined()
  })

  it('ignores queries until the manager is ready', async () => {
    const plugin = createPlugin()
    await expect(plugin.load.handler(`${iconPath}?use`)).resolves.toBeUndefined()
  })

  it('ignores files the manager does not know', async () => {
    const plugin = createPlugin({
      svgs: new Map(),
    })
    await expect(plugin.load.handler(`${iconPath}?use`)).resolves.toBeUndefined()
  })

  it('bakes the raw route without the dev hash in build', async () => {
    const plugin = createPlugin({
      svgs: new Map([
        [
          iconPath,
          svgObject(),
        ],
      ]),
      command: 'build',
    })
    const code = await plugin.load.handler(`${iconPath}?use`)
    expect(code).toContain('/__spritemap#sprite-spiriit')
    expect(code).not.toContain('testhash')
  })

  // the component's url is an asset url, which Vite gives the origin in dev (#140)
  it('puts server.origin on the url in dev', async () => {
    const plugin = createPlugin({
      svgs: new Map([
        [
          iconPath,
          svgObject(),
        ],
      ]),
      origin: 'http://localhost:5173',
    })
    expect(await plugin.load.handler(`${iconPath}?use`)).toContain('http://localhost:5173/__spritemap__testhash#sprite-spiriit')
  })

  // `idify` can return any string, not only a valid file name
  it('escapes an id that would end the attribute', async () => {
    const plugin = createPlugin({
      svgs: new Map([
        [
          iconPath,
          svgObject({ id: 'say "hi" & <bye>' }),
        ],
      ]),
    })
    for (const query of ['use', 'view']) {
      const code = await plugin.load.handler(`${iconPath}?${query}`)
      expect(code).toContain('#sprite-say \\"hi\\" & <bye>')
    }
  })

  it('omits the size attributes on ?view when the svg reports none', async () => {
    const plugin = createPlugin({
      svgs: new Map([
        [
          iconPath,
          svgObject({ width: 0, height: 0 }),
        ],
      ]),
    })
    const code = await plugin.load.handler(`${iconPath}?view`)
    expect(code).toContain('/__spritemap__testhash#sprite-spiriit-view')
    expect(code).not.toContain('width')
    expect(code).not.toContain('height')
  })
})
