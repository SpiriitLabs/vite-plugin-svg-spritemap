import type { ResolvedConfig } from 'vite'
import type { Glob } from '../src/types'
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { createLogger } from 'vite'
import { describe, expect, it } from 'vitest'
import { createRouteModuleId } from '../src/helpers/routeModule'
import VitePluginSvgSpritemap from '../src/index'
import { getPath } from './helpers/path'
import { handlerOf, pluginOf } from './helpers/plugin'

const ROOT = getPath('./fixtures/basic')
const RAW_ID = createRouteModuleId('/__spritemap', 'raw')

async function devPlugin(pattern: Glob) {
  const plugins = VitePluginSvgSpritemap(pattern, {
    svgo: false,
    oxvg: false,
    styles: false,
    types: false,
  })
  const common = pluginOf(plugins, 'common')
  const dev = pluginOf(plugins, 'dev')

  const config = {
    root: ROOT,
    logger: createLogger('silent'),
    command: 'serve',
    base: '/',
    server: {},
  } as unknown as ResolvedConfig

  await handlerOf(common.configResolved).call(undefined as never, config as never)
  handlerOf(dev.configResolved).call(undefined as never, config as never)
  await handlerOf(dev.buildStart).call({
    addWatchFile: () => {},
  } as never)

  return dev
}

const context = {
  environment: {
    config: { root: ROOT },
    hot: {
      send: () => {},
    },
    moduleGraph: {
      getModuleById: () => undefined,
      invalidateModule: () => {},
    },
  },
}

async function spritemapOf(dev: Awaited<ReturnType<typeof devPlugin>>): Promise<string> {
  const code = handlerOf(dev.load).call(undefined as never, RAW_ID as never) as string
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`)).default
}

describe('icon patterns in dev', () => {
  it.each([
    [
      'relative',
      ['svg/*.svg', '!svg/vite.svg'],
    ],
    [
      'absolute',
      [
        getPath('./fixtures/basic/svg/*.svg'),
        `!${getPath('./fixtures/basic/svg/vite.svg')}`,
      ],
    ],
    [
      'directory',
      ['{svg,flags}/*.svg', '!flags/**', '!svg/vite.svg'],
    ],
    [
      'empty',
      ['', 'svg/*.svg', '!svg/vite.svg'],
    ],
  ])('reads the %s pattern as the first scan does', async (_label, pattern) => {
    const dev = await devPlugin(pattern)
    expect(await spritemapOf(dev)).not.toContain('id="sprite-vite"')

    for (const file of ['flags/FR.svg', 'svg/vite.svg']) {
      const updated = await handlerOf(dev.hotUpdate).call(context as never, {
        file: `${ROOT}/${file}`,
        type: 'create',
        timestamp: 1,
      } as never)
      expect(updated).toBeUndefined()
    }

    const spritemap = await spritemapOf(dev)
    expect(spritemap).not.toContain('id="sprite-FR"')
    expect(spritemap).not.toContain('id="sprite-vite"')
    expect(spritemap).toContain('id="sprite-spiriit"')
  })

  it('leaves out a hidden file, as the first scan does', async () => {
    const dir = `${ROOT}/hidden-glob`
    await rm(dir, { recursive: true, force: true })
    await mkdir(`${dir}/.draft`, { recursive: true })
    const files = [`${dir}/.hidden.svg`, `${dir}/.draft/draft.svg`]
    await Promise.all([...files, `${dir}/shown.svg`].map(file => copyFile(`${ROOT}/svg/vite.svg`, file)))

    try {
      const dev = await devPlugin('hidden-glob/**/*.svg')
      for (const file of files) {
        const updated = await handlerOf(dev.hotUpdate).call(context as never, {
          file,
          type: 'update',
          timestamp: 1,
        } as never)
        expect(updated).toBeUndefined()
      }
      const spritemap = await spritemapOf(dev)
      expect(spritemap).toContain('id="sprite-shown"')
      expect(spritemap).not.toMatch(/id="sprite-(?:\.hidden|draft)"/)
    }
    finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('still applies a change to an icon the patterns keep', async () => {
    const dev = await devPlugin(['svg/*.svg', '!svg/vite.svg'])

    const updated = await handlerOf(dev.hotUpdate).call(context as never, {
      file: `${ROOT}/svg/spiriit.svg`,
      type: 'update',
      timestamp: 2,
    } as never)

    expect(updated).toEqual([])
  })
})
