import type { Browser, Page } from 'playwright'
import type { ResolvedConfig } from 'vite'
import type { SVGManager } from '../src/core/svgManager'
import type { DevtoolsSpritemap } from '../src/helpers/devtools'
import type { Shared, UserOptions } from '../src/types'
import type { DevtoolsContext, Panel } from './helpers/devtools'
import { promises as fs } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { createKitContext } from '@vitejs/devtools-kit/node'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright'
import stylus from 'stylus'
import { createLogger, resolveConfig } from 'vite'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDevtoolsSnapshot } from '../src/helpers/devtools'
import { createOptions } from '../src/helpers/options'
import VitePluginSvgSpritemap from '../src/index'
import { newClipboardPage, readClipboard, setVisibility } from './helpers/browser'
import { byName, fakeContext, fetchSpritemaps, setupDevtools, startPanel } from './helpers/devtools'
import { getPath } from './helpers/path'
import { handlerOf, pluginsOf } from './helpers/plugin'

const FORMATS = [
  'Name',
  'Symbol id',
  '<use>',
  '<img>',
  'CSS',
]

let browser: Browser

beforeAll(async () => {
  browser = await chromium.launch()
  return () => browser.close()
})

describe('createDevtoolsSnapshot', () => {
  it('lists no icon before the manager exists', () => {
    const shared: Shared = {
      svgManager: null,
      options: createOptions({
        route: { name: 'icons', url: '/__icons' },
      }).options,
      routeUrl: '/__icons',
      routeUrlBase: '/base/__icons',
      instances: [],
      routeNames: [],
    }
    shared.instances.push(shared)

    expect(createDevtoolsSnapshot(shared, '/', false)).toEqual({
      id: '0:/__icons',
      name: 'icons',
      root: '/',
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
    expect(createDevtoolsSnapshot(shared, '/', false).themable).toBe(false)
  })

  it('tells whether fragments, a mixin and Vue components are available', () => {
    const snapshot = (options: UserOptions, vue = false): DevtoolsSpritemap => createDevtoolsSnapshot({
      svgManager: null,
      options: createOptions(options).options,
      routeUrl: '/__spritemap',
      routeUrlBase: '/__spritemap',
      instances: [],
      routeNames: [],
    }, '/', vue)

    expect(snapshot({}, true).vue).toBe(true)
    expect('vue' in snapshot({})).toBe(false)
    // Without an output, the Vue plugin has no symbol to point at
    expect('vue' in snapshot({ output: false }, true)).toBe(false)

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

describe('createDevtoolsSnapshot, mixin', () => {
  it('flags the icons the stylesheet of the mixin leaves out', () => {
    const ids = ['ok', 'a.b', `it's "x"`]
    const svgs = new Map(ids.map(id => [
      `/icons/${id}.svg`,
      {
        id,
        filePath: `/icons/${id}.svg`,
        width: 1,
        height: 1,
        viewBox: [0, 0, 1, 1],
        source: '<svg/>',
      },
    ]))
    const flagged = (styles: UserOptions['styles']): string[] => createDevtoolsSnapshot({
      svgManager: { svgs, hash: 'abc' } as unknown as SVGManager,
      options: createOptions({ styles }).options,
      routeUrl: '/__spritemap',
      routeUrlBase: '/__spritemap',
      instances: [],
      routeNames: [],
    }, '/', false).icons.filter(icon => icon.noMixin).map(icon => icon.id)

    expect(flagged('sprites.less')).toEqual(['a.b', `it's "x"`])
    expect(flagged('sprites.styl')).toEqual([`it's "x"`])
    expect(flagged('sprites.scss')).toEqual([])
    // Without a mixin, there is no call to keep an icon out of
    expect(flagged('sprites.css')).toEqual([])
    expect(flagged({
      filename: 'sprites.less',
      include: ['data'],
    })).toEqual([])
    expect(flagged(false)).toEqual([])
  })
})

describe('devtools plugin outside a server', () => {
  it('serves the panel alone when the config exposes no plugins', () => {
    const [plugin] = pluginsOf(VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')), 'devtools')
    handlerOf(plugin.configResolved).call({}, {
      root: getPath('./fixtures/basic'),
      base: '/',
      plugins: [],
    } as unknown as ResolvedConfig)

    const { ctx, register } = fakeContext()
    setupDevtools([plugin], ctx)
    expect(register).toHaveBeenCalledOnce()
  })

  it('serves the panel when an older copy of the plugin comes first', async () => {
    const older = {
      name: 'vite-plugin-svg-spritemap:common',
      api: { routeName: 'icons' },
    }
    const { plugins } = await resolveConfig({
      configFile: false,
      root: getPath('./fixtures/basic'),
      logLevel: 'silent',
      plugins: [
        older,
        VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')),
      ],
    }, 'serve')

    const { ctx, register } = fakeContext()
    setupDevtools(pluginsOf(plugins, 'devtools'), ctx)
    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ badge: '0' }))
  })

  it('warns and stays off when the dock cannot be registered', () => {
    const [plugin] = pluginsOf(VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')), 'devtools')
    const logger = createLogger('silent')
    const warn = vi.spyOn(logger, 'warn')
    handlerOf(plugin.configResolved).call({}, {
      root: getPath('./fixtures/basic'),
      base: '/',
      plugins: [],
      logger,
    } as unknown as ResolvedConfig)

    const { ctx, register } = fakeContext()
    register.mockImplementation(() => {
      throw new Error('docks.register is not a function')
    })
    // Vite DevTools turns a setup that throws into a failed start of its own
    expect(() => setupDevtools([plugin], ctx)).not.toThrow()
    expect(warn).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('could not be registered and stays off: Error: docks.register is not a function'))
  })
})

describe('devtools panel', () => {
  let panelUrl: string
  let plugins: Panel['plugins']
  const { ctx, settings, register, update } = fakeContext()

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      base: '/base/',
      // other test files write svgs in this root, which would refresh the panel
      server: { port: 5196, watch: null },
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
    panelUrl = panel.url
    plugins = panel.plugins
    return () => panel.server.close()
  })

  // The server keeps them from one page to the next
  beforeEach(() => settings.clear())

  it('is hidden until Vite DevTools sets it up', async () => {
    // Vite's own html fallback answers instead
    expect((await fetch(`${panelUrl}api`)).headers.get('content-type')).toBe('text/html')
  })

  it('registers a single dock entry for every instance', () => {
    expect(plugins).toHaveLength(3)
    setupDevtools(plugins, ctx)

    expect(register).toHaveBeenCalledOnce()
    expect(register).toHaveBeenCalledWith({
      id: 'vite-plugin-svg-spritemap',
      title: 'SVG Spritemap',
      description: 'Browse, copy and theme the icons of every spritemap',
      icon: expect.stringMatching(/^mask:data:image\/svg\+xml,/),
      category: 'ui',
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
    expect(spritemaps.every(spritemap => spritemap.root === getPath('./fixtures/basic'))).toBe(true)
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
    const spritemaps = await fetchSpritemaps(panelUrl)
    expect(spritemaps[2].icons[0].variables).toEqual({ color: '#fff', weight: '2' })
    expect(spritemaps[1].icons.every(icon => !('variables' in icon))).toBe(true)
    expect(spritemaps.every(spritemap => spritemap.themable)).toBe(true)
  })

  it('serves the panel assets', async () => {
    const html = await fetch(panelUrl)
    expect(html.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await html.text()).toContain('<script type="module" crossorigin src="./panel.js"></script>')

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
    await Promise.all(plugins.map(plugin => handlerOf(plugin.buildStart).call({})))
    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce())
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
    plugins.forEach(plugin => handlerOf(plugin.hotUpdate).call({}, { file: '/icons/a.svg' }))
    handlerOf(plugins[1].hotUpdate).call({}, { file: '/src/main.ts' })

    expect((await reader.read()).value).toBe('data: update\n\n')
    expect(update).toHaveBeenCalledOnce()
    expect(update).toHaveBeenCalledWith({ badge: '8' })

    controller.abort()
    await wait(50)
    handlerOf(plugins[0].hotUpdate).call({}, { file: '/icons/a.svg' })
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(2))
  })

  it('renders a grid per spritemap and copies a name', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const sections = page.locator('.sprite-section')
    await expect.poll(() => sections.count()).toBe(3)
    expect(await sections.nth(0).locator('.icon-card').count()).toBe(4)
    expect(await sections.nth(1).locator('.icon-card').count()).toBe(3)
    expect(await page.locator('.panel-toolbar__summary').textContent()).toBe('8 icons · 3 spritemaps')
    expect(await sections.nth(1).locator('use').first().getAttribute('href')).toMatch(/^\/base\/__flags__\w+#flag-CH$/)
    // CH.svg starts its viewBox at y 85.333, which the symbol applies on its own
    expect(await sections.nth(1).locator('.icon-preview__svg').first().getAttribute('viewBox')).toBe('0 0 513 342')

    await page.getByRole('searchbox').fill('ch')
    expect(await page.locator('.icon-card:visible').count()).toBe(1)
    expect(await sections.nth(0).isVisible()).toBe(false)

    const copyButton = page.locator('.icon-card__copy:visible')
    await copyButton.click()
    await expect.poll(() => readClipboard(page)).toBe('CH')
    expect(await page.locator('.icon-card.is-copied').count()).toBe(1)

    expect(await page.locator('.panel-settings__popover').isVisible()).toBe(false)
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('group', { name: 'Copy as' }).getByText('<use>').click()
    await page.keyboard.press('Escape')
    expect(await page.locator('.panel-settings__popover').isVisible()).toBe(false)
    await copyButton.click()
    await expect.poll(() => readClipboard(page)).toBe('<svg><use href="/__flags#flag-CH"/></svg>')
    await expect.poll(() => page.locator('.ui-toast').textContent()).toBe('Copied <svg><use href="/__flags#flag-CH"/></svg>')

    await page.context().close()
  })

  it('shows the details of any icon, with every copy format', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const flags = byName(page, 'sprite-section', 'flags')
    const item = flags.locator('.icon-card').first()
    const card = item.locator('.icon-card__button')
    const details = page.locator('.icon-details__body')
    await expect.poll(() => card.count()).toBe(1)
    expect(await details.isVisible()).toBe(false)
    expect(await page.locator('.icon-details__empty').isVisible()).toBe(true)

    // The column is always there, so opening an icon doesn't move the cards
    const grid = flags.locator('.sprite-section__grid')
    const before = (await grid.boundingBox())!.width
    await card.click()
    expect(await details.isVisible()).toBe(true)
    expect((await grid.boundingBox())!.width).toBe(before)
    expect(await page.locator('.icon-details__empty').count()).toBe(0)
    // Opening the details moves the focus to them
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('icon-details')

    expect(await page.locator('.icon-details__title').textContent()).toBe('CH')
    expect(await page.locator('.icon-details__file').textContent()).toBe('flags/CH.svg')
    expect(await item.getAttribute('class')).toContain('is-selected')
    expect(await card.getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('.icon-details__variables').isVisible()).toBe(false)
    // No stylesheet on this spritemap, so no mixin to call
    expect(await details.locator('.copy-format__label').allTextContents()).toEqual(FORMATS)

    await details.locator('[data-format="img"]').click()
    await expect.poll(() => readClipboard(page)).toMatch(/^<img src="\/__flags#flag-CH-view" width="\d+" height="\d+" alt="">$/)
    await details.locator('[data-format="css"]').click()
    await expect.poll(() => readClipboard(page)).toBe('url(\'/__flags#flag-CH-view\')')

    // The copy button of a card copies in the Copy as format
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('group', { name: 'Copy as' }).getByText('CSS').click()
    // Escape closes the settings first, then the details
    await page.keyboard.press('Escape')
    expect(await page.locator('.panel-settings__popover').isVisible()).toBe(false)
    expect(await details.isVisible()).toBe(true)
    await item.locator('.icon-card__copy').click()
    await expect.poll(() => readClipboard(page)).toBe('url(\'/__flags#flag-CH-view\')')
    expect(await item.locator('.icon-card__copy').getAttribute('aria-label')).toBe('Copy css of CH')

    // A second click on the open card closes its details
    await card.click()
    expect(await details.isVisible()).toBe(false)
    await card.click()

    // Closing from inside the details gives the focus back to the card
    await page.getByRole('button', { name: 'Close the details' }).click()
    expect(await details.isVisible()).toBe(false)
    expect(await card.evaluate(button => button === document.activeElement)).toBe(true)

    await card.click()
    await page.keyboard.press('Escape')
    expect(await details.isVisible()).toBe(false)
    expect(await item.getAttribute('class')).not.toContain('is-selected')

    await page.context().close()
  })

  it('reorders and hides the copy formats', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const card = byName(page, 'sprite-section', 'flags').locator('.icon-card__button').first()
    await expect.poll(() => card.count()).toBe(1)
    await card.click()
    const labels = () => page.locator('.icon-details__body .copy-format__label').allTextContents()
    const copyAs = page.getByRole('group', { name: 'Copy as' })
    const copyAsLabels = () => copyAs.locator('label').allTextContents()
    expect(await labels()).toEqual(FORMATS)

    await page.getByRole('button', { name: 'Settings' }).click()
    const list = page.getByRole('table', { name: 'Copy formats' })
    expect(await list.getByRole('button', { name: 'Move Name up' }).isDisabled()).toBe(true)
    await list.getByRole('button', { name: 'Move CSS up' }).click()
    // The focus stays on the button whose row moved
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Move CSS up')
    const moved = [
      'Name',
      'Symbol id',
      '<use>',
      'CSS',
      '<img>',
    ]
    expect(await labels()).toEqual(moved)
    expect(await copyAsLabels()).toEqual(moved)

    // The details and Copy as each keep their own formats
    await list.getByRole('checkbox', { name: 'Symbol id in the details' }).uncheck()
    expect(await labels()).toEqual(['Name', '<use>', 'CSS', '<img>'])
    expect(await copyAsLabels()).toEqual(moved)
    await list.getByRole('checkbox', { name: '<use> in Copy as' }).uncheck()
    expect(await copyAsLabels()).toEqual(['Name', 'Symbol id', 'CSS', '<img>'])
    expect(await labels()).toEqual(['Name', '<use>', 'CSS', '<img>'])

    // Hiding the format Copy as uses moves it to the first one left
    await list.getByRole('checkbox', { name: 'Name in Copy as' }).uncheck()
    expect(await copyAs.getByRole('radio', { name: 'Symbol id' }).isChecked()).toBe(true)

    // Copy as keeps one format, the details none if asked
    for (const name of ['Symbol id', 'CSS'])
      await list.getByRole('checkbox', { name: `${name} in Copy as` }).uncheck()
    expect(await list.getByRole('checkbox', { name: '<img> in Copy as' }).isDisabled()).toBe(true)
    expect(await copyAsLabels()).toEqual(['<img>'])
    for (const name of ['Name', '<use>', 'CSS', '<img>'])
      await list.getByRole('checkbox', { name: `${name} in the details` }).uncheck()
    expect(await labels()).toEqual([])

    await page.reload()
    await page.getByRole('button', { name: 'Settings' }).click()
    expect(await copyAsLabels()).toEqual(['<img>'])
    await page.getByRole('button', { name: 'Reset formats' }).click()
    expect(await copyAsLabels()).toEqual(FORMATS)
    expect(await page.getByRole('button', { name: 'Reset formats' }).count()).toBe(0)

    await page.close()
  })

  it('copies a card in any format Copy as is given', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const copyAs = page.getByRole('group', { name: 'Copy as' })
    const themable = byName(page, 'sprite-section', 'themable').locator('.icon-card').first()
    const flag = byName(page, 'sprite-section', 'flags').locator('.icon-card').first()
    await expect.poll(() => themable.count()).toBe(1)

    await page.getByRole('button', { name: 'Settings' }).click()
    // The formats a project may lack start out of Copy as
    expect(await copyAs.locator('label').allTextContents()).toEqual(FORMATS)
    await page.getByRole('checkbox', { name: 'Mixin in Copy as' }).check()
    await copyAs.getByText('Mixin').click()
    await page.keyboard.press('Escape')

    await themable.locator('.icon-card__copy').click()
    await expect.poll(() => readClipboard(page)).toBe('@include sprite(\'themable\');')
    // A spritemap without a stylesheet copies a <use> instead
    await flag.locator('.icon-card__copy').click()
    await expect.poll(() => readClipboard(page)).toBe('<svg><use href="/__flags#flag-CH"/></svg>')

    await page.context().close()
  })

  it('opens the file of an icon in the editor', async () => {
    const page = await browser.newPage()
    const opened: URL[] = []
    await page.route('**/__open-in-editor**', (route) => {
      opened.push(new URL(route.request().url()))
      return route.fulfill({ status: 200, body: '' })
    })
    await page.goto(panelUrl)

    const card = byName(page, 'sprite-section', 'flags').locator('.icon-card__button').first()
    await card.click()
    await page.getByRole('button', { name: 'Open in editor' }).click()
    await expect.poll(() => opened.length).toBe(1)
    // Vite resolves a relative file from where the server was started, not from its root
    expect(opened[0].pathname).toBe('/base/__open-in-editor')
    expect(opened[0].searchParams.get('file')).toBe(getPath('./fixtures/basic/flags/CH.svg'))
    await expect.poll(() => page.locator('.ui-toast').textContent()).toBe('Asked the dev server to open flags/CH.svg')

    await card.focus()
    await page.keyboard.press('e')
    await expect.poll(() => opened.length).toBe(2)
    expect(opened[1].searchParams.get('file')).toBe(getPath('./fixtures/basic/flags/CH.svg'))

    // A held key opens the file once, not once per repeat
    await page.keyboard.down('e')
    await page.keyboard.down('e')
    await page.keyboard.down('e')
    await page.keyboard.up('e')
    await expect.poll(() => opened.length).toBe(3)
    await wait(100)
    expect(opened).toHaveLength(3)

    await page.route('**/__open-in-editor**', route => route.abort())
    await page.keyboard.press('e')
    await expect.poll(() => page.locator('.ui-toast').textContent()).toBe('Could not reach the dev server')
    expect(await page.locator('.ui-toast').getAttribute('class')).toContain('is-failed')

    await page.close()
  })

  it('reaches an icon on another Windows drive than the root', async () => {
    const page = await browser.newPage()
    const opened: (string | null)[] = []
    await page.route('**/__open-in-editor**', (route) => {
      opened.push(new URL(route.request().url()).searchParams.get('file'))
      return route.fulfill({ status: 200, body: '' })
    })
    // What `relative()` gives there: the absolute path
    await page.route('**/api', async (route) => {
      const [spritemap] = await fetchSpritemaps(panelUrl)
      const [icon] = spritemap.icons
      return route.fulfill({
        json: [
          {
            ...spritemap,
            root: 'C:/app',
            vue: true,
            icons: [
              { ...icon, id: 'near', file: 'icons/near.svg' },
              { ...icon, id: 'far', file: 'D:/shared/far.svg' },
            ],
          },
        ],
      })
    })
    await page.goto(panelUrl)

    const importUse = page.locator('.copy-format[data-format="import"] .copy-format__value')
    for (const [id, file, specifier] of [
      ['near', 'C:/app/icons/near.svg', '/icons/near.svg'],
      ['far', 'D:/shared/far.svg', 'D:/shared/far.svg'],
    ]) {
      await byName(page, 'icon-card', id).locator('.icon-card__button').click()
      await expect.poll(() => importUse.textContent()).toMatch(new RegExp(`from '${specifier}\\?use'$`))
      await page.getByRole('button', { name: 'Open in editor' }).click()
      await expect.poll(() => opened.at(-1)).toBe(file)
    }

    await page.close()
  })

  it('shows the variables of an icon and previews a value', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const card = byName(page, 'sprite-section', 'themable').locator('.icon-card__button')
    await expect.poll(() => card.locator('.icon-card__vars').textContent()).toBe('2 vars')
    expect(await page.locator('.icon-card__vars').count()).toBe(1)

    const details = page.locator('.icon-details__body')
    await card.click()
    expect(await details.isVisible()).toBe(true)
    expect(await card.getAttribute('aria-expanded')).toBe('true')
    expect(await page.locator('.icon-details__note').isVisible()).toBe(false)

    const color = page.getByLabel('--color', { exact: true })
    const defaults = details.locator('.variable-field__default')
    const copyCss = details.getByRole('button', { name: /^Copy (?:defaults as )?CSS$/ })
    const reset = details.getByRole('button', { name: 'Reset', exact: true })
    const mixin = details.locator('[data-format="mixin"] code')
    expect(await color.getAttribute('placeholder')).toBe('#fff')
    expect(await defaults.count()).toBe(0)
    expect(await copyCss.textContent()).toBe('Copy defaults as CSS')
    expect(await reset.isDisabled()).toBe(true)
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\');')

    const picker = details.getByLabel('Pick --color')
    expect(await picker.getAttribute('class')).not.toContain('is-unknown')
    await color.fill('currentColor')
    expect(await picker.getAttribute('class')).toContain('is-unknown')

    await color.fill('#f00')
    const preview = details.locator('.icon-preview__svg')
    expect(await preview.evaluate(svg => (svg as SVGElement).style.getPropertyValue('--color'))).toBe('#f00')
    expect(await defaults.allTextContents()).toEqual(['default #fff'])
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\', $variables: (\'color\': #f00));')
    expect(await copyCss.textContent()).toBe('Copy CSS')
    expect(await reset.isDisabled()).toBe(false)

    await copyCss.click()
    await expect.poll(() => readClipboard(page)).toBe('--color: #f00;')

    await page.getByLabel('--weight', { exact: true }).fill('1 2')
    expect(await mixin.textContent()).toBe('@include sprite(\'themable\', $variables: (\'color\': #f00, \'weight\': \'1 2\'));')

    await reset.click()
    expect(await preview.evaluate(svg => (svg as SVGElement).style.getPropertyValue('--color'))).toBe('')
    expect(await reset.isDisabled()).toBe(true)
    await copyCss.click()
    await expect.poll(() => readClipboard(page)).toBe('--color: #fff;\n--weight: 2;')

    await color.fill('#00f')
    await defaults.click()
    expect(await color.inputValue()).toBe('')
    expect(await reset.isDisabled()).toBe(true)

    await page.keyboard.press('Escape')
    expect(await details.isVisible()).toBe(false)
    expect(await card.getAttribute('aria-expanded')).toBe('false')

    await page.context().close()
  })

  it('searches collapsed sections, resizes the cards and moves with the arrow keys', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const sections = page.locator('.sprite-section')
    await expect.poll(() => sections.count()).toBe(3)
    const flags = sections.nth(1)
    const isOpen = () => flags.evaluate(element => (element as HTMLDetailsElement).open)
    const summary = page.locator('.panel-toolbar__summary')

    await flags.locator('summary').click()
    expect(await isOpen()).toBe(false)

    const search = page.getByRole('searchbox')
    await search.fill('ch')
    expect(await isOpen()).toBe(true)
    expect(await flags.locator('.icon-card:visible').count()).toBe(1)
    expect(await summary.textContent()).toBe('1 of 8 icons · 3 spritemaps')

    await search.fill('')
    expect(await isOpen()).toBe(false)
    expect(await summary.textContent()).toBe('8 icons · 3 spritemaps')

    const card = page.locator('.icon-card__button').first()
    const width = async () => (await card.boundingBox())!.width
    const medium = await width()
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('group', { name: 'Card size' }).getByText('Large').click()
    expect(await page.locator('.panel').getAttribute('class')).toContain('panel--large')
    expect(await width()).toBeGreaterThan(medium)

    const names = await sections.nth(0).locator('.icon-card__name').allTextContents()
    const focused = () => page.evaluate(() => document.activeElement?.querySelector('.icon-card__name')?.textContent)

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
    await page.keyboard.press('ArrowUp')
    expect(names).toContain(await focused())
    await page.keyboard.press('Home')
    expect(await focused()).toBe(names[0])

    await page.keyboard.press('Enter')
    expect(await page.locator('.icon-details__body').isVisible()).toBe(true)
    expect(await page.locator('.icon-details__title').textContent()).toBe(names[0])

    await page.close()
  })

  it('focuses the search with / after a click on an option', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const search = page.getByRole('searchbox')
    const isSearching = () => search.evaluate(input => input === document.activeElement)

    await page.getByRole('group', { name: 'Background' }).getByTitle('Dark').click()
    expect(await isSearching()).toBe(false)
    await page.keyboard.press('/')
    expect(await isSearching()).toBe(true)
    expect(await search.inputValue()).toBe('')

    // In a field that takes text, the key types
    await page.keyboard.press('/')
    expect(await search.inputValue()).toBe('/')
    await search.fill('')
    await byName(page, 'sprite-section', 'themable').locator('.icon-card__button').click()
    const color = page.getByLabel('--color', { exact: true })
    await color.press('/')
    expect(await color.inputValue()).toBe('/')

    await page.close()
  })

  it('hides a message that waited for the window to be shown again', async () => {
    const page = await browser.newPage()
    let opened = 0
    await page.route('**/__open-in-editor**', (route) => {
      opened++
      return route.fulfill({ status: 200, body: '' })
    })
    await page.goto(panelUrl)
    await page.locator('.icon-card__button').first().focus()

    // A browser runs no animation frame while its window is hidden, by the editor for one
    await page.evaluate(() => {
      const { requestAnimationFrame } = window
      const frames: FrameRequestCallback[] = []
      window.requestAnimationFrame = callback => frames.push(callback)
      window.addEventListener('resume-frames', () => {
        window.requestAnimationFrame = requestAnimationFrame
        frames.forEach(callback => callback(performance.now()))
      })
    })
    await page.keyboard.press('e')
    await expect.poll(() => opened).toBe(1)
    // Longer than a message stays
    await wait(2000)
    await page.evaluate(() => window.dispatchEvent(new Event('resume-frames')))

    const toast = () => page.locator('.ui-toast').getAttribute('class')
    await expect.poll(toast).toContain('is-visible')
    await expect.poll(toast, { timeout: 4000 }).not.toContain('is-visible')

    await page.close()
  })

  it('refuses anything but the settings of the panel', async () => {
    const patch = async (body: string) => (await fetch(`${panelUrl}settings`, { method: 'PATCH', body })).status
    const refused = [
      '',
      'nope',
      'null',
      '"nope"',
      '["nope"]',
      '{"nope":1}',
      '{"toString":1}',
      '{"collapsed":null}',
      '{"collapsed":[1]}',
      '{"bg":"red"}',
      '{"detailsWidth":"300"}',
      // One wrong setting refuses the others too
      '{"size":"l","copy":1}',
      JSON.stringify({
        collapsed: [
          'a'.repeat(70_000),
        ],
      }),
    ]
    for (const body of refused) {
      expect([
        body.slice(0, 40),
        await patch(body),
      ]).toEqual([
        body.slice(0, 40),
        400,
      ])
    }
    expect(settings.size).toBe(0)

    expect(await patch('{"size":"l","detailsWidth":null}')).toBe(204)
    // As written by hand, or by another version of the plugin
    settings.set('collapsed', null)
    const response = await fetch(`${panelUrl}settings`)
    expect(response.headers.get('content-type')).toBe('application/json')
    expect(await response.json()).toEqual({ size: 'l', detailsWidth: null })
  })

  it('waits for the saved settings before it shows anything', async () => {
    settings.set('size', 'l')
    const page = await browser.newPage()
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/settings', async (route) => {
      await held
      await route.continue()
    })

    const icons = page.waitForResponse('**/api')
    await page.goto(panelUrl)
    await icons
    const panel = page.locator('.panel')
    expect(await panel.count()).toBe(0)

    release()
    await panel.waitFor()
    expect(await panel.getAttribute('class')).toContain('panel--large')

    await page.close()
  })

  it('saves the changed settings alone, the last value of each', async () => {
    const page = await browser.newPage()
    const bodies: unknown[] = []
    let release = () => {}
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route('**/settings', async (route) => {
      if (route.request().method() === 'PATCH') {
        bodies.push(route.request().postDataJSON())
        await held
      }
      await route.continue()
    })
    await page.goto(panelUrl)

    await page.getByRole('button', { name: 'Settings' }).click()
    const size = page.getByRole('group', { name: 'Card size' })
    await size.getByText('Large').click()
    await expect.poll(() => bodies).toEqual([
      { size: 'l' },
    ])
    // While the first request is still on its way
    await size.getByText('Small').click()
    await size.getByText('Medium').click()
    await page.getByRole('group', { name: 'Background' }).getByTitle('Dark').click()
    release()

    await expect.poll(() => bodies).toEqual([
      { size: 'l' },
      { size: 'm', bg: 'dark' },
    ])
    await expect.poll(() => Object.fromEntries(settings)).toEqual({ size: 'm', bg: 'dark' })

    await page.close()
  })

  it('sends a setting again when the server could not save it', async () => {
    const page = await browser.newPage()
    let reachable = false
    await page.route('**/settings', route => reachable || route.request().method() === 'GET'
      ? route.continue()
      : route.abort())
    await page.goto(panelUrl)

    await page.getByRole('button', { name: 'Settings' }).click()
    const failed = page.waitForEvent('requestfailed')
    await page.getByRole('group', { name: 'Card size' }).getByText('Large').click()
    await failed
    expect(settings.size).toBe(0)

    reachable = true
    await page.getByRole('group', { name: 'Background' }).getByTitle('Dark').click()
    await expect.poll(() => Object.fromEntries(settings)).toEqual({ size: 'l', bg: 'dark' })

    await page.close()
  })

  it('saves nothing over settings it could not read, until it reads them', async () => {
    settings.set('size', 's')
    settings.set('hiddenDetails', ['css'])
    const page = await browser.newPage()
    let requests = 0
    await page.route('**/settings', (route) => {
      requests++
      return requests === 1
        ? route.abort()
        : route.continue()
    })
    await page.goto(panelUrl)

    // The defaults, rather than nothing
    await page.getByRole('group', { name: 'Background' }).getByTitle('Dark').click()
    await wait(100)
    expect(requests).toBe(1)
    expect(settings.has('bg')).toBe(false)

    await setVisibility(page, 'hidden')
    await setVisibility(page, 'visible')
    await expect.poll(() => Object.fromEntries(settings)).toEqual({
      size: 's',
      hiddenDetails: ['css'],
      bg: 'dark',
    })
    expect(await page.locator('.panel').getAttribute('class')).toContain('panel--small')

    await page.close()
  })

  it('follows the settings changed in another panel', async () => {
    const pages = [await browser.newPage(), await browser.newPage()]
    for (const page of pages) {
      const connected = page.waitForResponse('**/events')
      await page.goto(panelUrl)
      await connected
      await page.locator('.sprite-section').first().waitFor()
    }
    const areOpen = (page: Page) => page.locator('.sprite-section')
      .evaluateAll(all => all.map(section => (section as HTMLDetailsElement).open))

    await pages[0].locator('.sprite-section summary').nth(0).click()
    await expect.poll(() => areOpen(pages[1])).toEqual([false, true, true])
    await pages[1].locator('.sprite-section summary').nth(1).click()
    for (const page of pages)
      await expect.poll(() => areOpen(page)).toEqual([false, false, true])
    expect(settings.get('collapsed')).toHaveLength(2)

    for (const page of pages)
      await page.close()
  })

  it('closes the event stream while its tab is hidden, and catches up after', async () => {
    const page = await browser.newPage()
    const requests: string[] = []
    page.on('request', request => requests.push(request.url().replace(panelUrl, '')))
    const count = (path: string) => requests.filter(request => request === path).length
    const connected = page.waitForResponse('**/events')
    await page.goto(panelUrl)
    await connected
    await page.locator('.sprite-section').first().waitFor()

    const closed = page.waitForEvent('requestfailed', request => request.url().endsWith('/events'))
    await setVisibility(page, 'hidden')
    await closed
    settings.set('size', 'l')
    expect(['events', 'api', 'settings'].map(count)).toEqual([1, 1, 1])

    await setVisibility(page, 'visible')
    await expect.poll(() => page.locator('.panel').getAttribute('class')).toContain('panel--large')
    expect(['events', 'api', 'settings'].map(count)).toEqual([2, 2, 2])

    await page.close()
  })

  it('keeps the formats chosen while the project had Vue', async () => {
    const formatOrder = [
      'component',
      'name',
      'symbol',
      'use',
      'img',
      'css',
      'mixin',
      'import',
      'importView',
    ]
    const hiddenCopyAs = formatOrder.filter(format => format !== 'component')
    settings.set('copy', 'component')
    settings.set('formatOrder', formatOrder)
    settings.set('hiddenCopyAs', hiddenCopyAs)
    const page = await browser.newPage()
    await page.goto(panelUrl)
    await page.getByRole('button', { name: 'Settings' }).click()

    // The project offers none of the formats left in Copy as
    const copyAs = page.getByRole('group', { name: 'Copy as' })
    await expect.poll(() => copyAs.locator('label').allTextContents()).toEqual(['Name'])
    expect(await copyAs.getByRole('radio', { name: 'Name' }).isChecked()).toBe(true)
    expect(await page.getByRole('checkbox', { name: 'Name in Copy as' }).isDisabled()).toBe(true)

    await page.getByRole('button', { name: 'Move CSS up' }).click()
    await expect.poll(() => Object.fromEntries(settings)).toEqual({
      root: getPath('./fixtures/basic'),
      copy: 'component',
      hiddenCopyAs,
      formatOrder: [
        'component',
        'name',
        'symbol',
        'use',
        'css',
        'img',
        'mixin',
        'import',
        'importView',
      ],
    })

    await page.close()
  })

  it('resizes the details, and goes back to the default width', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const resizer = page.getByRole('separator', { name: 'Resize the details' })
    const width = async () => (await page.locator('.panel__details').boundingBox())!.width
    await resizer.waitFor()
    const initial = await width()

    await resizer.press('ArrowLeft')
    await expect.poll(width).toBe(initial + 16)
    await expect.poll(() => settings.get('detailsWidth')).toBe(initial + 16)
    await page.reload()
    await expect.poll(width).toBe(initial + 16)

    await resizer.dblclick()
    await expect.poll(width).toBe(initial)
    await expect.poll(() => settings.get('detailsWidth')).toBeNull()
    await page.reload()
    await resizer.waitFor()
    expect(await width()).toBe(initial)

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

    const summary = page.locator('.panel-toolbar__summary')
    await expect.poll(() => summary.textContent()).toBe('8 icons · 3 spritemaps')

    handlerOf(plugins[0].hotUpdate).call({}, { file: '/icons/a.svg' })
    await expect.poll(() => requests).toBe(2)
    handlerOf(plugins[0].hotUpdate).call({}, { file: '/icons/a.svg' })
    await expect.poll(() => requests).toBe(3)
    await wait(400)
    expect(await summary.textContent()).toBe('8 icons · 3 spritemaps')

    await page.close()
  })

  it('reads the icons again once the event stream opens again', async () => {
    const page = await browser.newPage()
    let streams = 0
    await page.route('**/events', (route) => {
      streams++
      // The first stream ends at once, as one cut by a restart of the server does
      return streams === 1
        ? route.fulfill({ contentType: 'text/event-stream', body: 'retry: 50\n\n' })
        : route.continue()
    })
    let requests = 0
    await page.route('**/api', (route) => {
      requests++
      return requests === 1
        ? route.fulfill({ json: [] })
        : route.continue()
    })
    await page.goto(panelUrl)

    const summary = page.locator('.panel-toolbar__summary')
    await expect.poll(() => summary.textContent()).toBe('8 icons · 3 spritemaps')
    expect(requests).toBe(2)

    await page.close()
  })
})

describe('devtools panel, the settings Vite DevTools saves', () => {
  let dir: string

  beforeAll(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'spritemap-devtools-'))
    return () => fs.rm(dir, { recursive: true, force: true })
  })

  /** Opens the panel of a project, with the store of Vite DevTools */
  async function visit(port: number, root: string) {
    const { server, url, plugins } = await startPanel({
      root: getPath(root),
      server: { port, watch: null },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')),
      ],
    })
    setupDevtools(plugins, await createKitContext({
      cwd: dir,
      mode: 'dev',
      host: {
        mountStatic: () => {},
        resolveOrigin: () => '',
        getStorageDir: () => dir,
      },
    }) as DevtoolsContext)
    // A context of its own, so nothing the browser stores is left
    const page = await browser.newPage()
    await page.goto(url)
    await page.locator('.sprite-section').waitFor()

    return {
      collapse: () => page.locator('.sprite-section summary').click(),
      setSize: async (size: string) => {
        await page.getByRole('button', { name: 'Settings' }).click()
        await page.getByRole('group', { name: 'Card size' }).getByText(size).click()
      },
      setCopyAs: async (format: string) => {
        await page.getByRole('button', { name: 'Settings' }).click()
        await page.getByRole('group', { name: 'Copy as' }).getByText(format).click()
        await page.keyboard.press('Escape')
      },
      setBackground: (background: string) => page.getByRole('group', { name: 'Background' }).getByTitle(background).click(),
      state: async () => ({
        copy: await page.locator('.icon-card__copy').first().getAttribute('title'),
        large: await page.locator('.panel--large').count() === 1,
        dark: await page.getByRole('radio', { name: 'Dark' }).isChecked(),
        open: await page.locator('.sprite-section').evaluate(section => (section as HTMLDetailsElement).open),
      }),
      close: async () => {
        await page.close()
        await server.close()
      },
    }
  }

  /** What every settings file holds, whatever its name */
  async function savedSettings(): Promise<Record<string, unknown>> {
    const files = await fs.readdir(join(dir, 'settings'), { recursive: true }).catch(() => [])
    const contents = await Promise.all(files.filter(file => file.endsWith('.json'))
      .map(async file => JSON.parse(await fs.readFile(join(dir, 'settings', file), 'utf8'))))
    return Object.assign({}, ...contents)
  }

  it('shares the look of the panel between projects, and keeps the rest in each', async () => {
    const icons = './fixtures/basic'
    const other = './fixtures/basic/flags'

    // Two servers at once, each with a copy of the settings it read at its start
    const first = await visit(5210, icons)
    const second = await visit(5211, other)
    expect(await first.state()).toEqual({
      copy: 'Copy name (C)',
      large: false,
      dark: false,
      open: true,
    })
    expect(await second.state()).toEqual({
      copy: 'Copy name (C)',
      large: false,
      dark: false,
      open: true,
    })
    await first.setCopyAs('CSS')
    await first.setSize('Large')
    await first.collapse()
    await expect.poll(savedSettings).toEqual({
      root: getPath('./fixtures/basic'),
      copy: 'css',
      size: 'l',
      collapsed: ['0:/__spritemap'],
    })
    await second.setBackground('Dark')
    await expect.poll(savedSettings).toEqual({
      root: getPath('./fixtures/basic'),
      copy: 'css',
      size: 'l',
      collapsed: ['0:/__spritemap'],
      bg: 'dark',
    })
    await first.close()
    await second.close()

    // Each on another port than before
    const again = await visit(5212, icons)
    expect(await again.state()).toEqual({
      copy: 'Copy css (C)',
      large: true,
      dark: true,
      open: false,
    })
    await again.close()
    const otherAgain = await visit(5213, other)
    expect(await otherAgain.state()).toEqual({
      copy: 'Copy name (C)',
      large: true,
      dark: true,
      open: true,
    })
    await otherAgain.close()
  })
})

describe('devtools panel, a change in the last instance', () => {
  const root = getPath('./fixtures/devtools-instances')
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>'

  it('is told once that instance has applied it, however long it takes', async () => {
    await fs.rm(root, { recursive: true, force: true })
    await fs.mkdir(`${root}/icons`, { recursive: true })
    await fs.mkdir(`${root}/flags`, { recursive: true })
    await fs.writeFile(`${root}/icons/a.svg`, svg)

    const options = { svgo: false, oxvg: false, styles: false } as const
    const { server, plugins } = await startPanel({
      root,
      server: { port: 5208 },
      plugins: [
        VitePluginSvgSpritemap('icons/*.svg', options),
        {
          name: 'slow',
          async hotUpdate() {
            await wait(200)
          },
        },
        VitePluginSvgSpritemap('flags/*.svg', { ...options, route: '/__flags' }),
      ],
    })
    try {
      const { ctx, update } = fakeContext()
      setupDevtools(plugins, ctx)
      await vi.waitFor(() => expect(update).toHaveBeenLastCalledWith({ badge: '1' }))
      update.mockClear()

      await fs.writeFile(`${root}/flags/fr.svg`, svg)
      await vi.waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
      expect(update.mock.calls).toEqual([
        [
          { badge: '2' },
        ],
      ])
    }
    finally {
      await server.close()
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})

describe('devtools panel, spritemaps sharing a name', () => {
  let panelUrl: string

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5209 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/ids/*.svg')),
        // Left on the default route too, as an instance added in a hurry is
        VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg')),
        VitePluginSvgSpritemap(getPath('./fixtures/basic/variables/themable.svg'), {
          route: { name: 'spritemap', url: '/__other' },
        }),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('shows the details of the icon clicked, and collapses one section at a time', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const sections = page.locator('.sprite-section')
    await expect.poll(() => sections.count()).toBe(3)

    const file = page.locator('.icon-details__file')
    for (const [index, expected] of ['ids/blue.svg', 'flags/CH.svg', 'variables/themable.svg'].entries()) {
      await sections.nth(index).locator('.icon-card__button').first().click()
      await expect.poll(() => file.textContent({ timeout: 1000 })).toBe(expected)
      expect(await page.locator('.icon-card.is-selected').count()).toBe(1)
    }

    await sections.nth(1).locator('summary').click()
    expect(await sections.evaluateAll(all => all.map(section => (section as HTMLDetailsElement).open))).toEqual([true, false, true])

    await page.close()
  })
})

describe('devtools panel, icons sharing an id', () => {
  let panelUrl: string

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5206 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/ids/*.svg'), {
          idify: () => 'same',
        }),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('lists only the icon the spritemap keeps, the first by path', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const cards = page.locator('.icon-card')
    await expect.poll(() => cards.count()).toBe(1)
    expect(await cards.locator('.icon-card__name').allTextContents()).toEqual(['same'])

    await cards.nth(0).locator('.icon-card__button').click()
    await expect.poll(() => page.locator('.icon-details__file').textContent()).toBe('ids/blue.svg')

    await page.close()
  })
})

describe('devtools panel, an icon the stylesheet leaves out', () => {
  let panelUrl: string

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5207 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/names/*.svg'), {
          styles: getPath('./fixtures/basic/styles/spritemap-devtools-names.less'),
        }),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('offers its mixin for the icons the stylesheet holds alone', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const card = (name: string) => byName(page, 'icon-card', name)
    const mixin = page.locator('.copy-format[data-format="mixin"]')
    const note = page.locator('.icon-details__note')
    await expect.poll(() => page.locator('.icon-card').count()).toBe(4)

    await card('ok').locator('.icon-card__button').click()
    await expect.poll(() => mixin.locator('.copy-format__value').textContent()).toBe('.sprite(\'ok\');')
    expect(await note.count()).toBe(0)

    // Less cannot hold a dot in a key
    await card('a\\.b').locator('.icon-card__button').click()
    await expect.poll(() => page.locator('.icon-details__title').textContent()).toBe('a.b')
    expect(await mixin.count()).toBe(0)
    expect(await note.textContent()).toContain('a Less stylesheet can\'t hold its id')

    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('checkbox', { name: 'Mixin in Copy as' }).check()
    await page.getByRole('group', { name: 'Copy as' }).getByText('Mixin').click()
    await page.keyboard.press('Escape')

    await card('ok').locator('.icon-card__copy').click()
    await expect.poll(() => readClipboard(page)).toBe('.sprite(\'ok\');')
    // A card without a mixin copies a <use> instead
    await card('a\\.b').locator('.icon-card__copy').click()
    await expect.poll(() => readClipboard(page)).toBe('<svg><use href="/__spritemap#sprite-a.b"/></svg>')

    await page.context().close()
  })
})

describe('devtools panel, an id to escape', () => {
  let panelUrl: string
  const id = `it's "a" & <b>`

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5211 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/names/ok.svg'), {
          idify: () => id,
        }),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('copies markup and CSS that point at the icon', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)
    await page.locator('.icon-card__button').click()

    const row = (format: string) => page.locator(`.copy-format[data-format="${format}"] .copy-format__value`).textContent()
    const attribute = async (format: string, selector: string, name: string) => page.evaluate(([html, selector, name]) => {
      const { content } = Object.assign(document.createElement('template'), { innerHTML: html })
      return content.querySelector(selector)?.getAttribute(name)
    }, [await row(format), selector, name] as [string, string, string])

    expect(await attribute('use', 'use', 'href')).toBe(`/__spritemap#sprite-${id}`)
    expect(await attribute('img', 'img', 'src')).toBe(`/__spritemap#sprite-${id}-view`)
    expect(await attribute('img', 'img', 'alt')).toBe('')

    const background = await page.evaluate((value) => {
      document.body.style.backgroundImage = value!
      return document.body.style.backgroundImage
    }, await row('css'))
    expect(background).toBe(`url("/__spritemap#sprite-${id.replaceAll('"', '\\"')}-view")`)

    await page.close()
  })
})

describe('devtools panel, a Stylus mixin', () => {
  let panelUrl: string
  const stylesheet = getPath('./fixtures/basic/styles/spritemap-devtools-names.styl')

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5210 },
      plugins: [
        VitePluginSvgSpritemap([
          getPath('./fixtures/basic/names/*.svg'),
          getPath('./fixtures/basic/variables/themable.svg'),
        ], { styles: stylesheet }),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('copies a call that compiles, whatever quote the id or a value holds', async () => {
    const page = await browser.newPage()
    await page.goto(panelUrl)

    const card = (name: string) => byName(page, 'icon-card', name).locator('.icon-card__button')
    const mixin = page.locator('.copy-format[data-format="mixin"] .copy-format__value')
    const compiled = async () => stylus.render(`@import '${stylesheet}'\n.icon\n  ${await mixin.textContent()}\n`)

    await card('it\'s').click()
    await expect.poll(() => mixin.textContent()).toBe('sprite("it\'s")')
    expect(await compiled()).toMatch(/\.icon \{\s*background: url\(/)

    await card('themable').click()
    const color = page.getByLabel('--color', { exact: true })
    await color.fill('it\'s')
    await expect.poll(() => mixin.textContent()).toBe('sprite(\'themable\', $variables: { \'color\': "it\'s" })')
    expect(await compiled()).toContain('it%26apos%3bs')

    // No quote mark is left for this one: Stylus joins two strings
    await color.fill('it\'s "x"')
    await expect.poll(() => mixin.textContent()).toBe('sprite(\'themable\', $variables: { \'color\': \'it\' + "\'" + \'s "x"\' })')
    expect(await compiled()).toContain('it%26apos%3bs %26quot%3bx%26quot%3b')

    await page.close()
  })
})

describe('devtools panel, currentColor', () => {
  let panelUrl: string

  beforeAll(async () => {
    const panel = await startPanel({
      root: getPath('./fixtures/basic'),
      server: { port: 5197 },
      plugins: [
        VitePluginSvgSpritemap(getPath('./fixtures/basic/current-color/*.svg')),
      ],
    })
    setupDevtools(panel.plugins)
    panelUrl = panel.url
    return () => panel.server.close()
  })

  it('reports the icons that paint with currentColor', async () => {
    const [spritemap] = await fetchSpritemaps(panelUrl)
    expect(spritemap.icons.map(({ id, currentColor }) => [id, currentColor])).toEqual([
      ['fixed', undefined],
      ['plain', true],
      ['stroke', true],
    ])
    expect('currentColor' in spritemap.icons[0]).toBe(false)
  })

  it('offers a color for an icon that paints with currentColor', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panelUrl)

    const card = (name: string) => byName(page, 'icon-card', name)
    await expect.poll(() => page.locator('.icon-card__color').count()).toBe(2)
    expect(await card('fixed').locator('.icon-card__color').count()).toBe(0)

    const details = page.locator('.icon-details__body')
    const color = page.getByLabel('color', { exact: true })
    const preview = details.locator('.icon-preview__svg')
    const copyCss = details.getByRole('button', { name: /^Copy (?:defaults as )?CSS$/ })
    const reset = details.getByRole('button', { name: 'Reset', exact: true })
    const previewColor = () => preview.evaluate(svg => (svg as SVGElement).style.color)
    const headings = async () => (await details.locator('.icon-details__heading').allTextContents()).map(text => text.trim())

    await card('fixed').locator('.icon-card__button').click()
    expect(await color.count()).toBe(0)
    expect(await page.locator('.icon-details__variables').isVisible()).toBe(false)

    // No variable on this one: the color is all there is to try
    await card('plain').locator('.icon-card__button').click()
    expect(await headings()).toEqual(['Copy', 'Color'])
    expect(await color.getAttribute('placeholder')).toBe('currentColor')
    const picker = details.getByLabel('Pick color')
    // Nothing typed yet: the color is the one the icon inherits, which a picker can't hold
    expect(await picker.getAttribute('class')).toContain('is-unknown')
    expect(await previewColor()).toBe('')
    expect(await copyCss.textContent()).toBe('Copy CSS')
    expect(await copyCss.isDisabled()).toBe(true)
    expect(await reset.isDisabled()).toBe(true)

    await color.fill('#f00')
    expect(await previewColor()).toBe('rgb(255, 0, 0)')
    expect(await picker.getAttribute('class')).not.toContain('is-unknown')
    expect(await picker.inputValue()).toBe('#ff0000')
    await copyCss.click()
    await expect.poll(() => readClipboard(page)).toBe('color: #f00;')

    await reset.click()
    expect(await color.inputValue()).toBe('')
    expect(await previewColor()).toBe('')

    // Another icon starts from the color it inherits again
    await color.fill('#f00')
    await card('stroke').locator('.icon-card__button').click()
    expect(await color.inputValue()).toBe('')
    expect(await headings()).toEqual(['Copy', 'Color', 'Variables'])
    expect(await copyCss.textContent()).toBe('Copy defaults as CSS')

    // A variable that defaults to currentColor follows the color typed, until it gets its own value
    const stroke = page.getByLabel('--stroke', { exact: true })
    const strokePicker = details.getByLabel('Pick --stroke')
    expect(await stroke.getAttribute('placeholder')).toBe('currentColor')
    expect(await strokePicker.getAttribute('class')).toContain('is-unknown')
    await color.fill('#00f')
    expect(await strokePicker.getAttribute('class')).not.toContain('is-unknown')
    expect(await strokePicker.inputValue()).toBe('#0000ff')
    // A color that is itself currentColor says nothing more
    await color.fill('currentColor')
    expect(await strokePicker.getAttribute('class')).toContain('is-unknown')
    await color.fill('#00f')

    await stroke.fill('#0f0')
    expect(await strokePicker.inputValue()).toBe('#00ff00')
    await copyCss.click()
    await expect.poll(() => readClipboard(page)).toBe('color: #00f;\n--stroke: #0f0;')

    // A number field that is given currentColor shows it in the color typed
    const weight = page.getByLabel('--weight', { exact: true })
    await weight.fill('currentColor')
    expect(await details.locator('.variable-field__swatch').evaluate(swatch => getComputedStyle(swatch).backgroundColor)).toBe('rgb(0, 0, 255)')

    await page.context().close()
  })
})

describe('devtools panel, Vue', () => {
  let panel: Panel

  beforeAll(async () => {
    panel = await startPanel({
      root: getPath('./fixtures/vue'),
      cacheDir: getPath('./fixtures/vue/node_modules/.vite-5198'),
      server: { port: 5198 },
      plugins: [
        vue(),
        // themable.svg sits outside the root, which the imports have to reach as well
        VitePluginSvgSpritemap([
          getPath('./fixtures/vue/svg/spiriit.svg'),
          getPath('./fixtures/basic/variables/themable.svg'),
        ]),
      ],
    })
    setupDevtools(panel.plugins)
    return () => panel.server.close()
  })

  it('tells the panel that icons load as Vue components', async () => {
    const [spritemap] = await fetchSpritemaps(panel.url)
    expect(spritemap.vue).toBe(true)
  })

  it('copies the imports and the component of an icon', async () => {
    const page = await newClipboardPage(browser)
    await page.goto(panel.url)

    const details = page.locator('.icon-details__body')
    const row = (format: string) => details.locator(`[data-format="${format}"] code`)
    const card = (id: string) => byName(page, 'icon-card', id).locator('.icon-card__button')

    await card('spiriit').click()
    expect(await details.locator('.copy-format__label').allTextContents()).toEqual([
      ...FORMATS,
      'Component',
      '?use',
      '?view',
    ])
    expect(await row('import').textContent()).toBe('import IconSpiriit from \'/svg/spiriit.svg?use\'')
    expect(await row('component').textContent()).toBe('<IconSpiriit />')
    expect(await row('importView').textContent()).toBe('import IconSpiriitView from \'/svg/spiriit.svg?view\'')

    await card('themable').click()
    const importUse = await row('import').textContent()
    const importView = await row('importView').textContent()
    expect(importUse).toBe('import IconThemable from \'/../basic/variables/themable.svg?use\'')
    expect(importView).toBe('import IconThemableView from \'/../basic/variables/themable.svg?view\'')

    // The values typed for the variables go on the component, which hands them to its `<use>`
    await page.getByLabel('--color', { exact: true }).fill('#f00')
    await page.getByLabel('--weight', { exact: true }).fill('1 2')
    expect(await row('component').textContent()).toBe('<IconThemable :style="{ \'--color\': \'#f00\', \'--weight\': \'1 2\' }" />')
    await details.locator('[data-format="component"]').click()
    await expect.poll(() => readClipboard(page)).toBe('<IconThemable :style="{ \'--color\': \'#f00\', \'--weight\': \'1 2\' }" />')

    // What is copied loads, from any file of the project
    for (const line of [importUse!, importView!]) {
      const path = line.match(/'(.+)'/)![1]
      const resolved = await panel.server.environments.client.pluginContainer.resolveId(path, getPath('./fixtures/vue/main.ts'))
      expect(resolved?.id).toBe(`${getPath('./fixtures/basic/variables/themable.svg')}?${path.split('?')[1]}`)
      expect(await panel.server.environments.client.transformRequest(resolved!.id)).toEqual(expect.objectContaining({
        code: expect.stringContaining('export function render'),
      }))
    }

    await page.context().close()
  })
})
