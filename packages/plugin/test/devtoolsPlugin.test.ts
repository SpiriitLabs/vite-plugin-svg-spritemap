import type { Plugin, UserConfig } from 'vite'
import type { SVGManager } from '../src/core/svgManager'
import type { DevtoolsSpritemap, PanelHost } from '../src/helpers/devtoolsContract'
import type { Shared, UserOptions } from '../src/types'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import Module, { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { createLogger } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDevtoolsSnapshot } from '../src/helpers/devtools'
import { loadPanel } from '../src/helpers/devtoolsPackage'
import { createOptions } from '../src/helpers/options'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'
import { handlerOf, pluginsOf } from './helpers/plugin'
import { startDevServer } from './helpers/server'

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

  it('tells whether an output, fragments, a mixin and Vue components are available', () => {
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

    expect(snapshot({ output: false }).noOutput).toBe(true)
    expect('noOutput' in snapshot({})).toBe(false)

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

describe('devtools plugin', () => {
  const PACKAGE = '@spiriit/vite-devtools-svg-spritemap'
  const cleanups: (() => Promise<unknown>)[] = []

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse())
      await cleanup()
  })

  /** A Vite root, which has the package of the panel when its code is given */
  async function createRoot(code?: string): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), 'spritemap-devtools-'))
    cleanups.push(() => rm(root, { recursive: true, force: true }))
    if (code) {
      const dir = join(root, 'node_modules', PACKAGE)
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, 'package.json'), JSON.stringify({
        name: PACKAGE,
        type: 'module',
        exports: {
          '.': { default: './index.js' },
        },
      }))
      await writeFile(join(dir, 'index.js'), code)
    }
    return root
  }

  /** The panel is made by the context, so a test can tell what it is given */
  const INSTALLED = 'export const createPanel = (ctx, host) => ctx.createPanel(host)'

  /** Starts a dev server and sets the plugin up as Vite DevTools does */
  async function start(root: string, plugins: UserConfig['plugins']) {
    const logger = createLogger('silent')
    const warn = vi.spyOn(logger, 'warn')
    const { server, url } = await startDevServer({
      root,
      base: '/base/',
      customLogger: logger,
      server: { port: 5220, watch: null },
      plugins,
    })
    cleanups.push(() => server.close())

    const notify = vi.fn()
    const createPanel = vi.fn((_host: PanelHost) => ({
      handle: (_req: unknown, res: { end: (body: string) => void }) => res.end('the panel'),
      notify,
    }))
    const devtools = pluginsOf(server.config.plugins, 'devtools')
    for (const plugin of devtools)
      await plugin.devtools!.setup({ createPanel } as unknown as Parameters<NonNullable<Plugin['devtools']>['setup']>[0])

    return {
      devtools,
      createPanel,
      notify,
      warn,
      request: async () => (await fetch(`${url}/__vite-plugin-svg-spritemap/`)).text(),
      names: () => createPanel.mock.calls[0][0].spritemaps().map(({ name }) => name),
    }
  }

  const icons = (options?: UserOptions) => VitePluginSvgSpritemap(getPath('./fixtures/basic/svg/*.svg'), options)
  const flags = (options?: UserOptions) => VitePluginSvgSpritemap(getPath('./fixtures/basic/flags/*.svg'), { route: '/__flags', ...options })

  it('suggests the package to a project that lacks it, and stays off', async () => {
    const { devtools, createPanel, warn, request } = await start(await createRoot(), [
      flags(),
    ])

    expect(devtools[0].devtools!.suggestions).toEqual([
      {
        package: PACKAGE,
        title: 'SVG Spritemap',
        icon: expect.stringMatching(/^mask:data:image\/svg\+xml,/),
      },
    ])
    expect(createPanel).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    expect(await request()).not.toBe('the panel')
  })

  it('ignores the package of another project of the workspace', async () => {
    const root = await createRoot()
    const other = await createRoot(INSTALLED)
    const { NODE_PATH } = process.env
    // Node reads the variable once, at its start
    const { _initPaths } = Module as unknown as { _initPaths: () => void }
    cleanups.push(async () => {
      vi.unstubAllEnvs()
      _initPaths()
      expect(process.env.NODE_PATH).toBe(NODE_PATH)
    })
    // As the scripts of pnpm do
    vi.stubEnv('NODE_PATH', join(other, 'node_modules'))
    _initPaths()

    expect(createRequire(join(root, 'package.json')).resolve(PACKAGE)).toContain('index.js')
    expect(await loadPanel(root)).toBeUndefined()
    expect(await loadPanel(join(other, 'packages/app'))).toBeTypeOf('function')
  })

  it('loads the panel once for every instance of a project that has it', async () => {
    const root = await createRoot(INSTALLED)
    // An older copy of the plugin publishes no instance
    const older = {
      name: 'vite-plugin-svg-spritemap:common',
      api: { routeName: 'icons' },
    }
    const { devtools, createPanel, names, notify, request } = await start(root, [
      older,
      icons(),
      flags(),
    ])

    expect(createPanel).toHaveBeenCalledOnce()
    expect(createPanel).toHaveBeenCalledWith(expect.objectContaining({
      url: '/base/__vite-plugin-svg-spritemap/',
      icon: expect.stringMatching(/^mask:data:image\/svg\+xml,/),
    }))
    expect(names()).toEqual(['spritemap', '__flags'])
    expect(await request()).toBe('the panel')

    notify.mockClear()
    await Promise.all(devtools.map(plugin => handlerOf(plugin.buildStart).call({})))
    expect(notify).toHaveBeenCalledOnce()
    devtools.forEach(plugin => handlerOf(plugin.hotUpdate).call({}, { file: '/icons/a.svg' }))
    expect(notify).toHaveBeenCalledTimes(2)
    devtools.forEach(plugin => handlerOf(plugin.hotUpdate).call({}, { file: '/src/main.ts' }))
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('leaves an instance out of the panel with devtools: false', async () => {
    const { devtools, createPanel, names, request } = await start(await createRoot(INSTALLED), [
      icons({ devtools: false }),
      flags(),
    ])

    expect(devtools).toHaveLength(1)
    expect(createPanel).toHaveBeenCalledOnce()
    expect(names()).toEqual(['__flags'])
    expect(await request()).toBe('the panel')
  })

  it('neither loads nor suggests the panel when every instance is out', async () => {
    const { devtools, createPanel, request } = await start(await createRoot(INSTALLED), [
      icons({ devtools: false }),
      flags({ devtools: false }),
    ])

    expect(devtools).toHaveLength(0)
    expect(createPanel).not.toHaveBeenCalled()
    expect(await request()).not.toBe('the panel')
  })

  // Vite DevTools turns a setup that throws into a failed start of its own
  it.each([
    ['cannot be loaded', 'throw new Error("broken package")', 'broken package'],
    ['cannot register its dock', 'export const createPanel = () => { throw new Error("docks.register is not a function") }', 'docks.register is not a function'],
  ])('warns and stays off when the panel %s', async (_, code, message) => {
    const { warn, request } = await start(await createRoot(code), [
      flags(),
    ])

    expect(warn).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(`could not be registered and stays off: Error: ${message}`))
    expect(await request()).not.toBe('the panel')
  })
})
