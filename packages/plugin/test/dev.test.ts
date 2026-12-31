import type { Browser, Page } from 'playwright'
import type { ViteDevServer } from 'vite'
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFailed, vi } from 'vitest'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'
import { startDevServer } from './helpers/server'

let server: ViteDevServer
let browser: Browser
// Resolved from the server after it listens. The requested port may already be
// taken (e.g. another dev server or Docker), in which case Vite falls back to a
// free port — so we navigate to the actual URL instead of a hardcoded one.
let baseUrl: string

beforeAll(async () => {
  browser = await chromium.launch()

  const dev = await startDevServer({
    root: getPath('./fixtures/basic'),
    server: {
      port: 5173,
      watch: {
        ignored: [
          getPath('./fixtures/basic/dist'),
        ], // ignore dist change because of parallized test
      },
    },
    plugins: [
      VitePluginSvgSpritemap([
        getPath('./fixtures/basic/svg/*.svg'),
        getPath('./fixtures/basic/hmr/*.svg'),
      ], {
        // own file, `styles.test.ts` snapshots `spritemap.css` in parallel
        styles: getPath('./fixtures/basic/styles/spritemap-dev.css'),
      }),
    ],
  })
  server = dev.server
  baseUrl = dev.url

  return async () => {
    await server.close()
    await browser.close()
  }
})

describe('dev server', () => {
  it('has HMR script', async () => {
    const page = await browser.newPage()
    await page.goto(baseUrl)
    const test
      = '<script type="module" src="/@vite-plugin-svg-spritemap/client"></script>'
    const result = await page.content()
    await page.close()
    expect(result.includes(test)).toBeTruthy()
  })

  it('transforms __spritemap declaration', async () => {
    const page = await browser.newPage()
    await page.goto(baseUrl)
    const result = await page.content()
    await page.close()
    expect(
      /<use xlink:href="\/__spritemap__[^\n\r#\u2028\u2029]*#.*"><\/use>/.test(result),
    ).toBeTruthy()
  })

  it('has route with SVG spritemap', async () => {
    const page = await browser.newPage()
    await page.goto(`${baseUrl}/__spritemap`)
    const result = await page.content()
    await page.close()
    expect(result).toMatchSnapshot()
  })

  const hmrVitePath = getPath(`./fixtures/basic/hmr/hmr-vite.svg`)
  const hmrViteName = 'sprite-hmr-vite'
  it('has HMR', async () => {
    try {
      await unlink(hmrVitePath)
    }
    catch {}
    onTestFailed(async () => {
      try {
        await unlink(hmrVitePath)
      }
      catch {}
    })

    const page = await browser.newPage()
    await page.goto(baseUrl)
    const viteLogo = (fill = 'currentColor') =>
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" aria-hidden="true" role="img" class="iconify iconify--file-icons" width="31.88" height="32" preserveAspectRatio="xMidYMid meet" viewBox="0 0 510 512"><path fill="${fill}" d="M493.89 58.275L355.178 83.558L379.282 0L186.79 37.718l-2.999 50.64L15.145 58.214C3.53 57.538-3.238 65.879 1.558 77.46l244.056 427.983c5.253 8.575 17.347 8.91 22.65 0L507.575 77.419c5.4-9.676-2.874-21.018-13.685-19.144zm-237 435.435L17.87 74.556l164.993 29.491l-7.778 131.365l67.632-15.608l-18.858 92.344l51.374-15.608l-25.495 123.397c-1.27 8.069 9.241 12.362 14.44.812l150.22-299.792l-74.135 14.308l10.086-34.962l140.91-25.684L256.89 493.71z"></path></svg>`

    // Helper function to wait for CSS to be updated by reading it from the filesystem
    // This avoids Vite's HMR transformation that wraps CSS in JavaScript
    const waitForCssUpdate = async (expectedContent?: string, maxRetries = 20): Promise<string> => {
      const cssPath = getPath('./fixtures/basic/styles/spritemap-dev.css')

      // Wait a bit for Vite to process the file change and write the CSS
      await new Promise(resolve => setTimeout(resolve, 200))

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          // Read the CSS file directly from the filesystem
          // This bypasses Vite's HMR transformation
          const text = await readFile(cssPath, 'utf-8')

          // If we're looking for specific content, check if it's present
          if (expectedContent && !text.includes(expectedContent)) {
            if (attempt < maxRetries - 1) {
              await new Promise(resolve => setTimeout(resolve, 150))
              continue
            }
          }

          return text
        }
        catch (error: any) {
          // File might not exist yet, wait and retry
          if (attempt < maxRetries - 1) {
            await new Promise(resolve => setTimeout(resolve, 150))
            continue
          }
          throw error
        }
      }

      throw new Error(`Failed to get CSS after ${maxRetries} attempts`)
    }

    // Create test
    await writeFile(hmrVitePath, viteLogo('red'))
    const text = await waitForCssUpdate(hmrViteName)
    expect(text).include(hmrViteName)

    // Update test
    await writeFile(hmrVitePath, viteLogo('#000'))
    const revertText = await waitForCssUpdate(hmrViteName)
    expect(revertText).include(hmrViteName)
    expect(text).not.toBe(revertText)

    // Delete test
    await unlink(hmrVitePath)
    const deleteText = await waitForCssUpdate()
    expect(deleteText).not.include(hmrViteName)

    await page.close()
  })

  const hmrFixedPath = getPath('./fixtures/basic/hmr/hmr-fixed.svg')
  it('adds a skipped icon once it is fixed', async () => {
    const cleanup = async () => {
      try {
        await unlink(hmrFixedPath)
      }
      catch {}
    }
    await cleanup()
    onTestFailed(cleanup)

    const warn = vi.spyOn(server.config.logger, 'warn')
    const spritemap = async () => (await fetch(`${baseUrl}/__spritemap`)).text()

    await writeFile(hmrFixedPath, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h10v10z"/></svg>')
    try {
      await vi.waitFor(() => {
        expect(warn.mock.calls.some(([message]) => message.includes('hmr-fixed') && message.includes('was skipped'))).toBe(true)
      }, { timeout: 5000 })
    }
    finally {
      warn.mockRestore()
    }
    expect(await spritemap()).not.toContain('sprite-hmr-fixed')

    await vi.waitFor(async () => {
      // written on every try: the watcher drops a change too close to the previous one
      await writeFile(hmrFixedPath, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>')
      expect(await spritemap()).toContain('id="sprite-hmr-fixed"')
    }, { timeout: 5000, interval: 200 })

    await cleanup()
    await vi.waitFor(async () => {
      expect(await spritemap()).not.toContain('sprite-hmr-fixed')
    }, { timeout: 5000, interval: 100 })
  })
})

// `writeFile` creates the file before it fills it, and the watcher drops a change too close to the creation
it('adds an icon the watcher reports before its content is written', async () => {
  const dir = getPath('./fixtures/basic/hmr-empty')
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const { server, url } = await startDevServer({
    root: getPath('./fixtures/basic'),
    logLevel: 'silent',
    server: {
      port: 5312,
      watch: {
        ignored: [`${dir}/**`],
      },
    },
    plugins: [
      VitePluginSvgSpritemap(`${dir}/*.svg`, { styles: false }),
    ],
  })

  try {
    await writeFile(`${dir}/late.svg`, '')
    server.watcher.emit('add', `${dir}/late.svg`)
    await wait(20)
    await writeFile(`${dir}/late.svg`, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>')

    await expect.poll(async () => (await fetch(`${url}/__spritemap`)).text(), { timeout: 3000 }).toContain('id="sprite-late"')
  }
  finally {
    await server.close()
    await rm(dir, { recursive: true, force: true })
  }
})

describe('injectSvgOnDev with several instances', () => {
  let instancesServer: ViteDevServer
  let instancesUrl: string
  let page: Page

  const hmrDir = getPath('./fixtures/basic/hmr-instances')
  const iconsWrapper = 'vite-plugin-svg-spritemap'
  const flagsWrapper = 'vite-plugin-svg-spritemap-/__flags'

  async function writeIcon(instance: string, name: string) {
    await writeFile(`${hmrDir}/${instance}/${name}.svg`, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>')
  }

  /** Every injected wrapper with its sorted symbol ids, in page order */
  function wrappers() {
    return page.evaluate(() => Array.from(
      document.querySelectorAll('body > div:has(> svg > symbol)'),
      wrapper => ({
        id: wrapper.id,
        symbols: Array.from(wrapper.querySelectorAll('symbol'), symbol => symbol.id).sort(),
      }),
    ))
  }

  async function openPage() {
    await page.goto(instancesUrl)
    await expect.poll(wrappers).toEqual([
      {
        id: iconsWrapper,
        symbols: expect.arrayContaining(['sprite-vite']),
      },
      {
        id: flagsWrapper,
        symbols: expect.arrayContaining(['sprite-FR']),
      },
    ])
    return wrappers()
  }

  beforeAll(async () => {
    // a leftover from a crashed run would show up in the wrappers
    await rm(hmrDir, { recursive: true, force: true })
    await Promise.all(['icons', 'flags', 'logos'].map(instance => mkdir(`${hmrDir}/${instance}`, { recursive: true })))

    const dev = await startDevServer({
      root: getPath('./fixtures/basic'),
      logLevel: 'silent',
      server: { port: 5310 },
      plugins: [
        VitePluginSvgSpritemap([
          getPath('./fixtures/basic/ids/*.svg'),
          `${hmrDir}/logos/*.svg`,
        ], {
          styles: false,
          route: { name: 'logos', url: '/logos.svg' },
        }),
        VitePluginSvgSpritemap([
          getPath('./fixtures/basic/svg/*.svg'),
          `${hmrDir}/icons/*.svg`,
        ], {
          styles: false,
          injectSvgOnDev: true,
          route: { name: 'icons', url: '/__icons' },
        }),
        VitePluginSvgSpritemap([
          getPath('./fixtures/basic/flags/*.svg'),
          `${hmrDir}/flags/*.svg`,
        ], {
          styles: false,
          injectSvgOnDev: true,
          // the dev server rewrites a route url in scripts, never this name in the client
          route: { name: '/__flags', url: '/__flags' },
        }),
      ],
    })
    instancesServer = dev.server
    instancesUrl = dev.url

    return async () => {
      await instancesServer.close()
      await rm(hmrDir, { recursive: true, force: true })
    }
  })

  beforeEach(async () => {
    page = await browser.newPage()
  })

  afterEach(async () => {
    await page.close()
  })

  it('injects one wrapper per instance and keeps each one, in place, through the others\' updates', async () => {
    const [icons, flags] = await openPage()
    expect(icons.symbols).not.toContain('sprite-FR')
    expect(flags.symbols).not.toContain('sprite-vite')

    await writeIcon('icons', 'hmr-icon')
    icons.symbols = [...icons.symbols, 'sprite-hmr-icon'].sort()
    await expect.poll(wrappers, { timeout: 10000 }).toEqual([icons, flags])

    await writeIcon('flags', 'hmr-flag')
    flags.symbols = [...flags.symbols, 'sprite-hmr-flag'].sort()
    await expect.poll(wrappers, { timeout: 10000 }).toEqual([icons, flags])

    await page.reload()
    await expect.poll(wrappers).toEqual([icons, flags])
  })

  it('leaves every wrapper alone on an update of an instance that does not inject', async () => {
    const before = await openPage()

    const update = page.waitForEvent('console', {
      predicate: message => message.text().includes('update for route logos'),
      timeout: 10000,
    })
    await writeIcon('logos', 'hmr-logo')
    await update

    expect(await wrappers()).toEqual(before)
  })

  it('gives a wrapper to each instance, even when they share a route', async () => {
    const instances = ['first', 'second', 'third']
    await Promise.all(instances.map(instance => mkdir(`${hmrDir}/${instance}`, { recursive: true })))
    await Promise.all(instances.map(instance => writeIcon(instance, instance)))

    const { server, url } = await startDevServer({
      root: getPath('./fixtures/basic'),
      logLevel: 'silent',
      server: { port: 5311 },
      plugins: instances.map(instance => VitePluginSvgSpritemap(`${hmrDir}/${instance}/*.svg`, {
        styles: false,
        injectSvgOnDev: true,
      })),
    })

    try {
      const [first, second, third] = [
        {
          id: iconsWrapper,
          symbols: ['sprite-first'],
        },
        {
          id: `${iconsWrapper}-spritemap`,
          symbols: ['sprite-second'],
        },
        {
          id: `${iconsWrapper}-spritemap-2`,
          symbols: ['sprite-third'],
        },
      ]
      await page.goto(url)
      await expect.poll(wrappers).toEqual([first, second, third])

      await writeIcon('third', 'hmr-third')
      third.symbols = ['sprite-hmr-third', 'sprite-third']
      await expect.poll(wrappers, { timeout: 10000 }).toEqual([first, second, third])

      await writeIcon('first', 'hmr-first')
      first.symbols = ['sprite-first', 'sprite-hmr-first']
      await expect.poll(wrappers, { timeout: 10000 }).toEqual([first, second, third])
    }
    finally {
      await server.close()
    }
  })

  it.each([
    ['an older copy of the plugin', 'older', '<svg><symbol id="older"></symbol></svg>'],
    ['an instance that does not inject but shares a name', 'icons', ''],
  ])('leaves every wrapper alone on an update of %s', async (_label, name, spritemap) => {
    const before = await openPage()

    const update = page.waitForEvent('console', message => message.text().includes(`update for route ${name}`))
    instancesServer.environments.client.hot.send({
      type: 'custom',
      event: 'vite-plugin-svg-spritemap:update',
      data: {
        id: 'hash',
        route: { name, url: '/__other' },
        spritemap,
      },
    })
    await update

    expect(await wrappers()).toEqual(before)
  })
})
