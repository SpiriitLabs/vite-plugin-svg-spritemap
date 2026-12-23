import type { Browser, Page } from 'playwright'
import type { ViteDevServer } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { normalizePath } from 'vite'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'
import { startDevServer } from './helpers/server'

const icons = {
  // the instance under test
  '/__spritemap': getPath('./fixtures/cache/icons/vite.svg'),
  // a second one whose route `/__spritemap` merely starts with
  '/__sprite': getPath('./fixtures/cache/flags/flag.svg'),
}
type Route = keyof typeof icons

// a 4:1 icon, told apart from the square one by the box it renders in
const edited = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="8" viewBox="0 0 32 8"><rect width="32" height="8"/></svg>'

let server: ViteDevServer
let browser: Browser
let baseUrl: string
const originals = new Map<Route, string>()

async function currentEtag(route: Route = '/__spritemap', signal?: AbortSignal): Promise<string> {
  const response = await fetch(`${baseUrl}${route}`, { signal })
  return response.headers.get('etag')!
}

/** Write a route's icon and wait for the dev server to serve the new spritemap */
async function writeIcon(content: string, route: Route = '/__spritemap'): Promise<string> {
  const before = await currentEtag(route)
  await writeFile(icons[route], content)
  await vi.waitFor(async () => {
    // `waitFor` never retries a pending try: one stuck request would use up the whole timeout
    expect(await currentEtag(route, AbortSignal.timeout(1000))).not.toBe(before)
  }, { timeout: 10000, interval: 50 })

  return (await currentEtag(route)).slice(1, -1)
}

async function openPage(): Promise<Page> {
  const page = await browser.newPage()
  await page.goto(baseUrl)
  await page.waitForLoadState('networkidle')
  return page
}

/** Width to height ratio of what a `<use>` renders, once its sprite has loaded */
function renderedRatio(page: Page, selector: string): Promise<number> {
  return page.evaluate((selector) => {
    const box = document.querySelector<SVGUseElement>(selector)!.getBBox()
    return box.height
      ? Math.round(box.width / box.height)
      : 0
  }, selector)
}

beforeAll(async () => {
  for (const [route, path] of Object.entries(icons))
    originals.set(route as Route, await readFile(path, 'utf8'))

  browser = await chromium.launch()
  const dev = await startDevServer({
    root: getPath('./fixtures/cache'),
    logLevel: 'silent',
    server: { port: 0 },
    plugins: [
      VitePluginSvgSpritemap(getPath('./fixtures/cache/icons/*.svg')),
      VitePluginSvgSpritemap(getPath('./fixtures/cache/flags/*.svg'), { route: '/__sprite' }),
    ],
  })
  server = dev.server
  baseUrl = dev.url

  // listen() resolves before chokidar watches every file, and a write made earlier is never seen
  await vi.waitFor(() => {
    const watched = Object.entries(server.watcher.getWatched())
      .flatMap(([directory, names]) => names.map(name => normalizePath(join(directory, name))))
    expect(watched).toEqual(expect.arrayContaining(Object.values(icons)))
  }, { timeout: 10000, interval: 50 })
})

afterEach(async () => {
  for (const [route, original] of originals) {
    if (await readFile(icons[route], 'utf8') !== original)
      await writeIcon(original, route)
  }
})

afterAll(async () => {
  await server.close()
  await browser.close()
})

describe('dev spritemap caching (#141)', () => {
  it('lets the browser keep the spritemap, revalidated on every use', async () => {
    const etag = await currentEtag()

    // every hash answers with the current spritemap, the current one included
    for (const url of [`/__spritemap__${etag.slice(1, -1)}`, '/__spritemap', '/__spritemap__0utdated']) {
      const response = await fetch(`${baseUrl}${url}`)
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-cache')
      expect(response.headers.get('etag')).toBe(etag)
      expect(response.headers.get('content-type')).toBe('image/svg+xml')
      expect(await response.text()).toContain('<symbol')
    }
  })

  it('answers a revalidation that names the current spritemap with a 304', async () => {
    const etag = await currentEtag()

    for (const header of [
      etag,
      `W/${etag}`,
      `"other", ${etag}`,
      '*',
    ]) {
      const response = await fetch(`${baseUrl}/__spritemap`, {
        headers: { 'if-none-match': header },
      })
      expect(response.status).toBe(304)
      expect(await response.text()).toBe('')
    }

    const response = await fetch(`${baseUrl}/__spritemap`, {
      headers: { 'if-none-match': '"other"' },
    })
    expect(response.status).toBe(200)
  })

  it('answers HEAD with the headers alone and leaves other methods to the server', async () => {
    const etag = await currentEtag()

    const head = await fetch(`${baseUrl}/__spritemap`, { method: 'HEAD' })
    expect(head.status).toBe(200)
    expect(head.headers.get('etag')).toBe(etag)
    expect(await head.text()).toBe('')

    const post = await fetch(`${baseUrl}/__spritemap`, { method: 'POST' })
    expect(post.headers.get('etag')).toBeNull()
  })

  it('shows an edit to a reference mounted later with the url it held before', async () => {
    const page = await openPage()
    await page.evaluate(() => (window as any).mount())
    await vi.waitFor(async () => expect(await renderedRatio(page, '#mounts use')).toBe(1))

    const updated = page.waitForEvent('console', message => message.text().includes('update for route spritemap'))
    const next = await writeIcon(edited)
    await updated

    // the page and its module still hold the hash served before the edit
    const href = await page.evaluate(() => (window as any).mount().getAttribute('href'))
    expect(href).not.toContain(next)
    await vi.waitFor(async () => expect(await renderedRatio(page, '#mounts use')).toBe(4), { timeout: 5000, interval: 50 })
    // a reference already in the page is moved onto the new hash
    expect(await page.evaluate(() => document.querySelector('#first use')!.getAttribute('href'))).toBe(`/__spritemap__${next}#sprite-vite`)

    await page.close()
  })

  it('updates each instance\'s references alone, routes that start alike included', async () => {
    const page = await openPage()
    const href = (selector: string) => page.evaluate(selector => document.querySelector(`${selector} use`)!.getAttribute('href'), selector)
    const [spritemap, sprite] = [await currentEtag(), await currentEtag('/__sprite')].map(etag => etag.slice(1, -1))

    // on load, each instance's transform wrote its own hash into its own route
    expect(await href('#first')).toBe(`/__spritemap__${spritemap}#sprite-vite`)
    expect(await href('#flag')).toBe(`/__sprite__${sprite}#sprite-flag`)

    const updated = page.waitForEvent('console', message => message.text().includes('update for route __sprite'))
    const next = await writeIcon(edited, '/__sprite')
    await updated

    // the shorter route moves, the longer one that merely starts like it stays
    expect(await href('#flag')).toBe(`/__sprite__${next}#sprite-flag`)
    expect(await href('#first')).toBe(`/__spritemap__${spritemap}#sprite-vite`)

    await page.close()
  })
})
