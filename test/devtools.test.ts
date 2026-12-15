import type {} from '@vitejs/devtools-kit'
import type { Browser } from 'playwright'
import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite'
import type { DevtoolsSpritemap } from '../src/helpers/devtools'
import type { Shared } from '../src/types'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createDevtoolsSnapshot } from '../src/helpers/devtools'
import { createOptions } from '../src/helpers/options'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'

type DevtoolsContext = Parameters<NonNullable<Plugin['devtools']>['setup']>[0]

function fakeContext() {
  const update = vi.fn()
  const register = vi.fn(() => ({ update }))
  return {
    ctx: {
      docks: { register },
    } as unknown as DevtoolsContext,
    register,
    update,
  }
}

function devtoolsPlugins(plugins: readonly Plugin[]): Plugin[] {
  return plugins.filter(plugin => plugin.name === 'vite-plugin-svg-spritemap:devtools')
}

function callHook(hook: unknown, context: unknown, ...args: unknown[]) {
  return (hook as (...args: unknown[]) => unknown).apply(context, args)
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

describe('createDevtoolsSnapshot', () => {
  it('lists no icon before the manager exists', () => {
    const shared: Shared = {
      svgManager: null,
      options: createOptions({
        route: { name: 'icons', url: '/__icons' },
      }).options,
      routeUrl: '/__icons',
      routeUrlBase: '/base/__icons',
    }

    expect(createDevtoolsSnapshot(shared, '/')).toEqual({
      name: 'icons',
      route: '/__icons',
      href: '/base/__icons',
      prefix: 'sprite-',
      icons: [],
    })
  })
})

describe('devtools plugin outside a server', () => {
  it('serves the panel alone when the config exposes no plugins', () => {
    const [plugin] = devtoolsPlugins(VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')))
    callHook(plugin.configResolved, {}, {
      root: getPath('./fixtures/basic'),
      base: '/',
      plugins: [],
    } as unknown as ResolvedConfig)

    const { ctx, register } = fakeContext()
    plugin.devtools!.setup(ctx)
    expect(register).toHaveBeenCalledOnce()
  })
})

describe('devtools panel', () => {
  let server: ViteDevServer
  let browser: Browser
  let panelUrl: string
  let plugins: Plugin[]
  const { ctx, register, update } = fakeContext()

  beforeAll(async () => {
    browser = await chromium.launch()
    server = await createServer({
      configFile: false,
      root: getPath('./fixtures/basic'),
      base: '/base/',
      logLevel: 'silent',
      optimizeDeps: { noDiscovery: true },
      server: { port: 5196 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/svg/*.svg')),
        VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg'), {
          prefix: 'flag-',
          route: { name: 'flags', url: '/__flags' },
        }),
        VitePluginSvgSpritemap(getPath('./fixtures/basic/variables/themable.svg'), {
          route: { name: 'themable', url: '/__themable' },
        }),
      ],
    })
    await server.listen()
    panelUrl = `${server.resolvedUrls!.local[0]}__vite-plugin-svg-spritemap/`
    plugins = devtoolsPlugins(server.config.plugins)
  })

  afterAll(async () => {
    await server.close()
    await browser.close()
  })

  it('is hidden until Vite DevTools sets it up', async () => {
    // Vite's own html fallback answers instead
    expect((await fetch(`${panelUrl}api`)).headers.get('content-type')).toBe('text/html')
  })

  it('registers a single dock entry for every instance', () => {
    expect(plugins).toHaveLength(3)
    plugins.forEach(plugin => plugin.devtools!.setup(ctx))

    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith({
      id: 'vite-plugin-svg-spritemap',
      title: 'SVG Spritemap',
      icon: 'ph:squares-four-duotone',
      type: 'iframe',
      url: '/base/__vite-plugin-svg-spritemap/',
      badge: '8',
    })
  })

  it('lists every spritemap', async () => {
    const response = await fetch(`${panelUrl}api`)
    expect(response.headers.get('content-type')).toBe('application/json')

    const spritemaps: DevtoolsSpritemap[] = await response.json()
    expect(spritemaps.map(({ name, route, prefix, icons }) => ({
      name,
      route,
      prefix,
      icons: icons.length,
    }))).toEqual([
      {
        name: 'spritemap',
        route: '/__spritemap',
        prefix: 'sprite-',
        icons: 4,
      },
      {
        name: 'flags',
        route: '/__flags',
        prefix: 'flag-',
        icons: 3,
      },
      {
        name: 'themable',
        route: '/__themable',
        prefix: 'sprite-',
        icons: 1,
      },
    ])
    expect(spritemaps[0].href).toMatch(/^\/base\/__spritemap__\w+$/)
    expect(spritemaps[1].icons[0]).toEqual({
      id: 'CH',
      symbolId: 'flag-CH',
      file: 'flags/CH.svg',
      width: expect.any(Number),
      height: expect.any(Number),
      viewBox: expect.any(Array),
    })
  })

  it('reports the variables an icon declares', async () => {
    const spritemaps: DevtoolsSpritemap[] = await (await fetch(`${panelUrl}api`)).json()
    expect(spritemaps[2].icons[0].variables).toEqual({ color: '#fff', weight: '2' })
    expect(spritemaps[1].icons.every(icon => !('variables' in icon))).toBe(true)
  })

  it('serves the panel assets', async () => {
    const html = await fetch(panelUrl)
    expect(html.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await html.text()).toContain('<script type="module" src="panel.js"></script>')

    expect((await fetch(`${panelUrl}panel.js?v=1`)).headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    expect((await fetch(`${panelUrl}panel.css`)).headers.get('content-type')).toBe('text/css; charset=utf-8')
  })

  it('falls through for anything else', async () => {
    expect(await (await fetch(`${panelUrl}nope`)).text()).not.toContain('panel.js')
    expect((await fetch(`${panelUrl}api`, { method: 'POST' })).headers.get('content-type')).not.toBe('application/json')
  })

  it('tells the panel once an svg changed', async () => {
    const controller = new AbortController()
    const response = await fetch(`${panelUrl}events`, { signal: controller.signal })
    expect(response.headers.get('content-type')).toBe('text/event-stream')
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
    expect((await reader.read()).value).toBe(': connected\n\n')

    update.mockClear()
    // Every instance and every environment calls the hook for one change
    plugins.forEach(plugin => callHook(plugin.hotUpdate, {}, { file: '/icons/a.svg' }))
    callHook(plugins[1].hotUpdate, {}, { file: '/src/main.ts' })

    expect((await reader.read()).value).toBe('data: update\n\n')
    expect(update).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledWith({ badge: '8' })

    controller.abort()
    await wait(50)
    callHook(plugins[0].hotUpdate, {}, { file: '/icons/a.svg' })
    await wait(100)
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('renders a grid per spritemap and copies a name', async () => {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    await page.goto(panelUrl)

    const sections = page.locator('[data-sprite]')
    await expect.poll(() => sections.count()).toBe(3)
    expect(await sections.nth(0).locator('.icon').count()).toBe(4)
    expect(await sections.nth(1).locator('.icon').count()).toBe(3)
    expect(await page.locator('[data-summary]').textContent()).toBe('8 icons · 3 spritemaps')
    expect(await sections.nth(1).locator('use').first().getAttribute('href')).toMatch(/^\/base\/__flags__\w+#flag-CH$/)

    await page.locator('[data-search]').fill('ch')
    expect(await page.locator('.icon:visible').count()).toBe(1)
    expect(await sections.nth(0).isVisible()).toBe(false)

    await page.locator('.icon:visible').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('CH')

    await page.locator('label', { hasText: '<use>' }).click()
    await page.locator('.icon:visible').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('<svg><use href="/__flags#flag-CH"/></svg>')
    await expect.poll(() => page.locator('[data-toast]').textContent()).toBe('Copied <svg><use href="/__flags#flag-CH"/></svg>')

    await context.close()
  })
})
