import type {} from '@vitejs/devtools-kit'
import type { Browser } from 'playwright'
import type { Plugin, ResolvedConfig, ViteDevServer } from 'vite'
import type { DevtoolsSpritemap } from '../src/helpers/devtools'
import type { Shared, UserOptions } from '../src/types'
import { promises as fs } from 'node:fs'
import { request } from 'node:http'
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
      themable: true,
      view: true,
      icons: [],
    })

    shared.options = createOptions({
      variables: { spritemap: 'resolve' },
    }).options
    expect(createDevtoolsSnapshot(shared, '/').themable).toBe(false)
  })

  it('tells whether fragments and a mixin are available', () => {
    const snapshot = (options: UserOptions): DevtoolsSpritemap => createDevtoolsSnapshot({
      svgManager: null,
      options: createOptions(options).options,
      routeUrl: '/__spritemap',
      routeUrlBase: '/__spritemap',
    }, '/')

    expect(snapshot({ output: false }).view).toBe(false)
    expect(snapshot({
      output: { view: false },
    }).view).toBe(false)
    expect(snapshot({
      output: { use: false },
    }).view).toBe(false)

    expect(snapshot({ styles: 'sprites.scss' }).mixin).toEqual({ lang: 'scss', name: 'sprite' })
    expect(snapshot({
      styles: {
        filename: 'sprites.less',
        names: { mixin: 'icon' },
      },
    }).mixin).toEqual({ lang: 'less', name: 'icon' })
    expect(snapshot({
      styles: {
        filename: 'sprites.styl',
        include: ['mixin'],
      },
    }).mixin).toEqual({ lang: 'styl', name: 'sprite' })
    expect('mixin' in snapshot({ styles: 'sprites.css' })).toBe(false)
    expect('mixin' in snapshot({
      styles: {
        filename: 'sprites.scss',
        include: ['data'],
      },
    })).toBe(false)
    expect('mixin' in snapshot({
      styles: { filename: 'sprites.scss', include: false },
    })).toBe(false)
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

  it('ignores the `api.devtools` of another plugin', () => {
    const [plugin] = devtoolsPlugins(VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')))
    const other = {
      name: 'other',
      api: { devtools: {} },
    }
    callHook(plugin.configResolved, {}, {
      root: getPath('./fixtures/basic'),
      base: '/',
      plugins: [other, plugin, other],
    } as unknown as ResolvedConfig)

    const { ctx, register } = fakeContext()
    plugin.devtools!.setup(ctx)
    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ badge: '0' }))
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
          styles: getPath('./fixtures/basic/styles/spritemap-devtools.scss'),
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
      icon: {
        light: expect.stringMatching(/^data:image\/svg\+xml,/),
        dark: expect.stringMatching(/^data:image\/svg\+xml,/),
      },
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
    expect(spritemaps.every(spritemap => spritemap.themable)).toBe(true)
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

  it('hands a failed read of a panel asset to the error handler', async () => {
    const readFile = vi.spyOn(fs, 'readFile').mockRejectedValueOnce(new Error('ENOENT'))
    expect((await fetch(`${panelUrl}panel.js`)).status).toBe(500)
    readFile.mockRestore()
    expect((await fetch(`${panelUrl}panel.js`)).status).toBe(200)
  })

  it('sits behind the host check of Vite', async () => {
    const status = await new Promise<number | undefined>((resolve, reject) => {
      request(`${panelUrl}api`, {
        headers: { host: 'attacker.example' },
      }, (res) => {
        res.resume()
        resolve(res.statusCode)
      }).on('error', reject).end()
    })
    expect(status).toBe(403)
  })

  it('refreshes the badge once the first scan of the icons ends', async () => {
    update.mockClear()
    // The dock can be registered before the scan ends, when its count still reads 0
    await Promise.all(plugins.map(plugin => callHook(plugin.buildStart, {})))
    await wait(100)
    expect(update).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledWith({ badge: '8' })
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
    // CH.svg starts its viewBox at y 85.333, which the symbol applies on its own
    expect(await sections.nth(1).locator('.preview svg').first().getAttribute('viewBox')).toBe('0 0 513 342')

    await page.locator('[data-search]').fill('ch')
    expect(await page.locator('.icon:visible').count()).toBe(1)
    expect(await sections.nth(0).isVisible()).toBe(false)

    await page.locator('li:visible [data-copy]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('CH')

    await page.locator('label', { hasText: '<use>' }).click()
    await page.locator('li:visible [data-copy]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('<svg><use href="/__flags#flag-CH"/></svg>')
    await expect.poll(() => page.locator('[data-toast]').textContent()).toBe('Copied <svg><use href="/__flags#flag-CH"/></svg>')

    await context.close()
  })

  it('shows the details of any icon, with every copy format', async () => {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    await page.goto(panelUrl)

    const item = page.locator('[data-sprite="flags"] li').first()
    const details = page.locator('[data-details-body]')
    await expect.poll(() => item.locator('.icon').count()).toBe(1)
    expect(await details.isVisible()).toBe(false)
    expect(await page.locator('[data-details-empty]').isVisible()).toBe(true)

    // The column is always there, so opening an icon doesn't move the cards
    // Measured in one go, so a live reload of the list can't come in between
    const [before, after] = await page.evaluate(() => {
      const grid = document.querySelector('[data-sprite="flags"] .grid')!
      const width = grid.getBoundingClientRect().width
      grid.querySelector<HTMLElement>('.icon')!.click()
      return [width, grid.getBoundingClientRect().width]
    })
    expect(after).toBe(before)
    expect(await page.locator('[data-details-empty]').isVisible()).toBe(false)
    await item.locator('.icon').click()

    await item.locator('.icon').click()
    expect(await details.isVisible()).toBe(true)
    expect(await page.locator('[data-details-title]').textContent()).toBe('CH')
    expect(await page.locator('[data-details-file]').textContent()).toBe('flags/CH.svg')
    expect(await item.getAttribute('data-selected')).toBe('')
    expect(await item.locator('.icon').getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('[data-details-variables]').isVisible()).toBe(false)
    // No stylesheet on this spritemap, so no mixin to call
    expect(await details.locator('.format-label').allTextContents()).toEqual([
      'Name',
      'Symbol id',
      '<use>',
      '<img>',
      'CSS',
    ])

    await details.locator('[data-format="img"]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/^<img src="\/__flags#flag-CH-view" width="\d+" height="\d+" alt="">$/)
    await details.locator('[data-format="css"]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('url(\'/__flags#flag-CH-view\')')

    // The copy button of a card copies in the Copy as format
    await page.locator('label', { hasText: 'CSS' }).click()
    await item.locator('[data-copy]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('url(\'/__flags#flag-CH-view\')')
    expect(await item.locator('[data-copy]').getAttribute('aria-label')).toBe('Copy css of CH')

    // A second click on the open card closes its details
    await item.locator('.icon').click()
    expect(await details.isVisible()).toBe(false)
    await item.locator('.icon').click()

    await page.keyboard.press('Escape')
    expect(await details.isVisible()).toBe(false)
    expect(await item.getAttribute('data-selected')).toBe(null)

    await context.close()
  })

  it('shows the variables of an icon and previews a value', async () => {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    await page.goto(panelUrl)

    const vars = page.locator('[data-sprite="themable"] .icon[data-vars]')
    await expect.poll(() => vars.locator('.vars-badge').textContent()).toBe('2 vars')
    expect(await page.locator('.vars-badge').count()).toBe(1)

    const details = page.locator('[data-details-body]')
    await vars.click()
    expect(await details.isVisible()).toBe(true)
    expect(await vars.getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('[data-details-note]').isVisible()).toBe(false)

    const color = page.locator('#var-color')
    const copyCss = page.locator('[data-details-copy]')
    const reset = page.locator('[data-details-reset]')
    const mixin = details.locator('[data-format="mixin"] code')
    expect(await color.getAttribute('placeholder')).toBe('#fff')
    expect(await details.locator('.var-default:visible').count()).toBe(0)
    expect(await copyCss.textContent()).toBe('Copy defaults as CSS')
    expect(await reset.isDisabled()).toBe(true)
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\');')

    await color.fill('#f00')
    const preview = details.locator('[data-details-preview] svg')
    expect(await preview.evaluate(svg => svg.style.getPropertyValue('--color'))).toBe('#f00')
    expect(await details.locator('.var-default:visible').allTextContents()).toEqual(['default #fff'])
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\', $variables: (\'color\': #f00));')
    expect(await copyCss.textContent()).toBe('Copy CSS')
    expect(await reset.isDisabled()).toBe(false)

    await copyCss.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('--color: #f00;')

    await page.locator('#var-weight').fill('1 2')
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\', $variables: (\'color\': #f00, \'weight\': \'1 2\'));')

    await reset.click()
    expect(await preview.evaluate(svg => svg.style.getPropertyValue('--color'))).toBe('')
    expect(await reset.isDisabled()).toBe(true)
    await copyCss.click()
    // The Windows clipboard turns \n into \r\n
    await expect.poll(async () => (await page.evaluate(() => navigator.clipboard.readText())).replaceAll('\r\n', '\n')).toBe('--color: #fff;\n--weight: 2;')

    await color.fill('#00f')
    await details.locator('.var-default:visible').click()
    expect(await color.inputValue()).toBe('')
    expect(await reset.isDisabled()).toBe(true)

    await page.keyboard.press('Escape')
    expect(await details.isVisible()).toBe(false)
    expect(await vars.getAttribute('aria-expanded')).toBe('false')

    await context.close()
  })

  it('searches collapsed sections, resizes the cards and moves with the arrow keys', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const sections = page.locator('[data-sprite]')
    await expect.poll(() => sections.count()).toBe(3)
    const flags = sections.nth(1)
    const isOpen = () => flags.evaluate((section: HTMLDetailsElement) => section.open)

    await flags.locator('summary').click()
    expect(await isOpen()).toBe(false)

    const search = page.locator('[data-search]')
    await search.fill('ch')
    expect(await isOpen()).toBe(true)
    expect(await flags.locator('.icon:visible').count()).toBe(1)
    expect(await page.locator('[data-summary]').textContent()).toBe('1 of 8 icons · 3 spritemaps')

    await search.fill('')
    expect(await isOpen()).toBe(false)
    expect(await page.locator('[data-summary]').textContent()).toBe('8 icons · 3 spritemaps')

    const card = page.locator('.icon').first()
    const width = async () => (await card.boundingBox())!.width
    const medium = await width()
    await page.locator('label[title="Large"]').click()
    expect(await page.evaluate(() => document.body.dataset.size)).toBe('l')
    expect(await width()).toBeGreaterThan(medium)

    const names = await sections.nth(0).locator('.icon').evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.name))
    const focused = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.name)

    await search.focus()
    await page.keyboard.press('ArrowDown')
    expect(await focused()).toBe(names[0])
    await page.keyboard.press('ArrowRight')
    expect(await focused()).toBe(names[1])
    await page.keyboard.press('ArrowLeft')
    expect(await focused()).toBe(names[0])
    await page.keyboard.press('End')
    // The collapsed flags are skipped: the last card is the themable one
    expect(await focused()).toBe('themable')
    await page.keyboard.press('Home')
    expect(await focused()).toBe(names[0])

    await page.keyboard.press('Enter')
    expect(await page.locator('[data-details-body]').isVisible()).toBe(true)
    expect((await page.locator('[data-details-title]').textContent())!.toLowerCase()).toBe(names[0])

    await page.close()
  })

  it('keeps the latest icon list when an older request resolves last', async () => {
    const page = await browser.newPage()
    let requests = 0
    await page.route('**/api', async (route) => {
      requests++
      if (requests !== 2)
        return route.continue()
      await wait(300)
      return route.fulfill({ json: [] })
    })
    await page.goto(panelUrl)

    const summary = page.locator('[data-summary]')
    await expect.poll(() => summary.textContent()).toBe('8 icons · 3 spritemaps')

    callHook(plugins[0].hotUpdate, {}, { file: '/icons/a.svg' })
    await expect.poll(() => requests).toBe(2)
    callHook(plugins[0].hotUpdate, {}, { file: '/icons/a.svg' })
    await expect.poll(() => requests).toBe(3)
    await wait(400)
    expect(await summary.textContent()).toBe('8 icons · 3 spritemaps')

    await page.close()
  })
})
