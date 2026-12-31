import type { ResolvedConfig, ViteDevServer } from 'vite'
import type { Shared } from '../src/types'
import { promises as fs } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import * as sass from 'sass'
import { createLogger } from 'vite'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { SVGManager } from '../src/core/svgManager'
import { createDevtoolsSnapshot } from '../src/helpers/devtools'
import { createOptions } from '../src/helpers/options'
import VitePluginSvgSpritemap from '../src/index'
import { buildVite } from './helpers/build'
import { getPath } from './helpers/path'
import { startDevServer } from './helpers/server'

const fixtures = getPath('./fixtures/basic/duplicate-ids')
const A = 'M1 1h8v8H1z'
const B = 'M2 2h16v16H2z'

function icon(path: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="${path}"/></svg>`
}

function symbols(spritemap: string, id: string): string[] {
  return spritemap.match(new RegExp(`<symbol[^>]*id="${id}"[\\s\\S]*?</symbol>`, 'g')) ?? []
}

function duplicateWarnings(messages: unknown[][], id: string): string[] {
  return messages.flat().map(String).filter(message => message.includes(`have the same id (${id})`))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('two icons with the same id', () => {
  it('keeps the first by path in the spritemap, the stylesheet and the types', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const styles = getPath('./fixtures/basic/styles/duplicate-ids.scss')
    const types = getPath('./fixtures/basic/types/duplicate-ids.d.ts')

    const result = await buildVite({
      name: 'duplicate_ids',
      path: './fixtures/basic/duplicate-ids/**/*.svg',
      options: {
        svgo: false,
        oxvg: false,
        styles,
        types,
      },
    })

    const asset = 'output' in result
      ? result.output.find(item => item.name?.startsWith('spritemap.') && item.name.endsWith('.svg'))
      : undefined
    const spritemap = asset && 'source' in asset
      ? String(asset.source)
      : ''
    const arrows = symbols(spritemap, 'sprite-arrow')
    expect(arrows).toHaveLength(1)
    expect(arrows[0]).toContain(A)
    expect(spritemap).not.toContain(B)
    expect(symbols(spritemap, 'sprite-circle')).toHaveLength(1)

    const warnings = duplicateWarnings(warn.mock.calls, 'arrow')
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toContain(`${fixtures}/a/arrow.svg`)
    expect(warnings[0]).toContain(`${fixtures}/b/arrow.svg`)

    const scss = await fs.readFile(styles, 'utf8')
    const { css } = sass.compileString(`${scss}
.arrow { @include sprite('arrow'); }`)
    expect(css).toMatch(/\.arrow \{\s*background: url\("data:image\/svg\+xml/)
    expect(scss.match(/'arrow': \(/g)).toHaveLength(1)

    const declarations = await fs.readFile(types, 'utf8')
    expect(declarations.match(/'arrow'/g)).toHaveLength(1)
  })

  it('lists in the DevTools panel only the icon the spritemap keeps', async () => {
    const { options } = createOptions({ svgo: false, oxvg: false })
    const config = {
      root: fixtures,
      logger: createLogger('silent'),
    } as unknown as ResolvedConfig
    const svgManager = new SVGManager(`${fixtures}/**/*.svg`, options, config, '/__spritemap')
    await svgManager.updateAll()

    const shared: Shared = {
      options,
      svgManager,
      routeUrl: '/__spritemap',
      routeUrlBase: '/__spritemap',
      instances: [],
      routeNames: [],
    }
    const { icons } = createDevtoolsSnapshot(shared, fixtures, false)

    expect(icons.map(({ id, file }) => [id, file])).toEqual([
      ['arrow', 'a/arrow.svg'],
      ['circle', 'b/circle.svg'],
    ])
  })
})

describe('two icons with the same id on the dev server', () => {
  const root = getPath('./fixtures/duplicate-ids-dev')
  let server: ViteDevServer
  let url: string
  const warn = vi.fn()

  beforeAll(async () => {
    await fs.rm(root, { recursive: true, force: true })
    for (const [file, path] of [
      ['a/arrow.svg', A],
      ['b/arrow.svg', B],
    ]) {
      await fs.mkdir(`${root}/${file.split('/')[0]}`, { recursive: true })
      await fs.writeFile(`${root}/${file}`, icon(path), 'utf8')
    }
    // for the icons added below: the watcher never sees a folder created while it starts
    await fs.mkdir(`${root}/0`)
    await fs.mkdir(`${root}/c`)

    const logger = createLogger('silent')
    logger.warn = warn
    const dev = await startDevServer({
      root,
      customLogger: logger,
      plugins: [
        VitePluginSvgSpritemap(`${root}/**/*.svg`, { svgo: false, oxvg: false }),
      ],
    })
    server = dev.server
    url = dev.url
  })

  afterAll(async () => {
    await server?.close()
    await fs.rm(root, { recursive: true, force: true })
  })

  async function spritemap(): Promise<string> {
    return (await fetch(`${url}/__spritemap`)).text()
  }

  async function until(check: () => Promise<boolean> | boolean): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await check())
        return
      await wait(50)
    }
    throw new Error('timed out')
  }

  async function arrow(): Promise<string | undefined> {
    const arrows = symbols(await spritemap(), 'sprite-arrow')
    expect(arrows.length).toBeLessThanOrEqual(1)
    return arrows[0]
  }

  it('keeps the first by path as files come and go', async () => {
    expect(await arrow()).toContain(A)

    // sorts after `a/`: it does not take the id over
    await until(async () => {
      // written on every try: nor does it report a file added while it starts
      await fs.writeFile(`${root}/c/arrow.svg`, icon('M3 3h4v4H3z'), 'utf8')
      return duplicateWarnings(warn.mock.calls, 'arrow').some(message => message.includes(`${root}/c/arrow.svg`))
    })
    const warning = duplicateWarnings(warn.mock.calls, 'arrow').at(-1)
    expect(warning).toContain(`${root}/a/arrow.svg`)
    expect(warning).toContain(`${root}/b/arrow.svg`)
    expect(await arrow()).toContain(A)

    // sorts before `a/`: it does
    await until(async () => {
      await fs.writeFile(`${root}/0/arrow.svg`, icon('M4 4h2v2H4z'), 'utf8')
      return (await arrow())?.includes('M4 4h2v2H4z') ?? false
    })

    await fs.rm(`${root}/0`, { recursive: true })
    await until(async () => (await arrow())?.includes(A) ?? false)

    // the next claimant by path takes over
    await fs.rm(`${root}/a`, { recursive: true })
    await until(async () => (await arrow())?.includes(B) ?? false)
  })
})
