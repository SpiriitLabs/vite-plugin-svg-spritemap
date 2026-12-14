import type { ResolvedConfig } from 'vite'
import { promises as fsp } from 'node:fs'
import svgToMiniDataURI from 'mini-svg-data-uri'
import { createLogger, normalizePath } from 'vite'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Styles } from '../src/core/styles'
import { SVGManager } from '../src/core/svgManager'
import { createOptions } from '../src/helpers/options'
import { getPath } from './helpers/path'

vi.mock('mini-svg-data-uri', async (importOriginal) => {
  // the package types use `export =`, but vitest's ESM interop serves it as a default export
  const mod = await importOriginal<{ default: typeof svgToMiniDataURI }>()
  return {
    default: vi.fn(mod.default),
  }
})

const root = getPath('./fixtures/regeneration')
const iconsDir = `${root}/svg`
const stylesPath = `${root}/out/spritemap.css`
const typesPath = `${root}/out/icons.ts`

function icon(fill: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path fill="${fill}" d="M0 0h10v10z"/></svg>`
}

function createManager(stylesFilename = 'out/spritemap.css') {
  // Only `root` and `logger` are ever read
  const config = {
    root,
    logger: createLogger('silent'),
  } as unknown as ResolvedConfig

  const { options } = createOptions({
    svgo: false,
    oxvg: false,
    styles: stylesFilename,
    types: 'out/icons.ts',
  })

  return new SVGManager(`${iconsDir}/*.svg`, options, config, '/__spritemap')
}

beforeAll(async () => {
  await fsp.mkdir(iconsDir, { recursive: true })
  for (const name of ['one', 'two', 'three'])
    await fsp.writeFile(`${iconsDir}/${name}.svg`, icon('red'), 'utf8')
})

afterAll(async () => {
  await fsp.rm(root, { recursive: true, force: true })
})

describe('regeneration on HMR updates', () => {
  it('skips the style/type writes when their content is unchanged', async () => {
    const manager = createManager()
    const spy = vi.spyOn(fsp, 'writeFile')
    const writesTo = (path: string) =>
      spy.mock.calls.filter(([target]) => normalizePath(String(target)) === path).length

    await manager.updateAll()
    expect(writesTo(stylesPath)).toBe(1)
    expect(writesTo(typesPath)).toBe(1)

    // same icon content: nothing to rewrite
    spy.mockClear()
    await manager.update(`${iconsDir}/one.svg`, 'update')
    expect(writesTo(stylesPath)).toBe(0)
    expect(writesTo(typesPath)).toBe(0)

    // changed icon content: styles change, but the ids (and so the types) do not
    await fsp.writeFile(`${iconsDir}/one.svg`, icon('blue'), 'utf8')
    spy.mockClear()
    await manager.update(`${iconsDir}/one.svg`, 'update')
    expect(writesTo(stylesPath)).toBe(1)
    expect(writesTo(typesPath)).toBe(0)

    spy.mockRestore()
  })

  it('re-encodes only the changed icon, not the whole set', async () => {
    const manager = createManager()
    await manager.updateAll()

    vi.mocked(svgToMiniDataURI).mockClear()
    await manager.update(`${iconsDir}/two.svg`, 'update')
    expect(svgToMiniDataURI).toHaveBeenCalledTimes(1)
  })

  it('rewrites a generated file that was deleted from disk', async () => {
    const manager = createManager()
    await manager.updateAll()

    await fsp.rm(stylesPath)
    await fsp.rm(typesPath)

    // content-identical update: the cache on its own would skip both writes
    await manager.update(`${iconsDir}/one.svg`, 'update')

    await expect(fsp.access(stylesPath)).resolves.toBeUndefined()
    await expect(fsp.access(typesPath)).resolves.toBeUndefined()
  })

  it('reads the style template from disk only once per language', async () => {
    const manager = createManager('out/spritemap.scss')
    await manager.updateAll()

    const spy = vi.spyOn(fsp, 'readFile')
    await manager.update(`${iconsDir}/three.svg`, 'update')
    const templateReads = spy.mock.calls.filter(([target]) =>
      String(target).endsWith('template.scss'))
    expect(templateReads).toHaveLength(0)

    spy.mockRestore()
  })
})

describe('regeneration on concurrent changes', () => {
  const burstDir = `${root}/burst`
  const burstStyles = `${root}/out/burst.css`
  const burstTypes = `${root}/out/burst.ts`
  const names = Array.from({ length: 10 }, (_, index) => `icon-${index}`)
  const iconPath = (name: string) => `${burstDir}/${name}.svg`

  function createBurstManager() {
    const config = {
      root,
      logger: createLogger('silent'),
    } as unknown as ResolvedConfig
    const { options } = createOptions({
      svgo: false,
      oxvg: false,
      styles: 'out/burst.css',
      types: 'out/burst.ts',
      // the fill is in the id, so a stale types file shows too
      idify: (name, svg) => `${name}-${/fill="(\w+)"/.exec(svg.source)?.[1]}`,
    })
    return new SVGManager(`${burstDir}/*.svg`, options, config, '/__spritemap')
  }

  beforeEach(async () => {
    await fsp.rm(burstDir, { recursive: true, force: true })
    await fsp.mkdir(burstDir, { recursive: true })
    for (const name of names)
      await fsp.writeFile(iconPath(name), icon('red'), 'utf8')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('leaves the files describing the final set when an earlier write lands late', async () => {
    const manager = createBurstManager()
    await manager.updateAll()

    // the first write is held until the second change has had time to write its own
    const generate = Styles.prototype.generate
    let release!: () => void
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    let calls = 0
    vi.spyOn(Styles.prototype, 'generate').mockImplementation(async function (this: Styles) {
      calls++
      if (calls === 1)
        await held
      return generate.call(this)
    })

    await fsp.writeFile(iconPath('icon-0'), icon('blue'), 'utf8')
    await fsp.writeFile(iconPath('icon-1'), icon('green'), 'utf8')
    const first = manager.update(iconPath('icon-0'), 'update')
    await vi.waitFor(() => expect(calls).toBe(1))
    const second = manager.update(iconPath('icon-1'), 'update')
    await Promise.race([
      second,
      new Promise(resolve => setTimeout(resolve, 100)),
    ])
    release()
    await Promise.all([first, second])

    const styles = await fsp.readFile(burstStyles, 'utf8')
    const types = await fsp.readFile(burstTypes, 'utf8')
    expect(styles).toContain('.sprite-icon-0-blue')
    expect(styles).toContain('.sprite-icon-1-green')
    expect(types).toContain('\'icon-1-green\'')

    // a no-op change regenerates from the settled set: nothing should move
    vi.restoreAllMocks()
    await manager.update(iconPath('icon-2'), 'update')
    expect(await fsp.readFile(burstStyles, 'utf8')).toBe(styles)
    expect(await fsp.readFile(burstTypes, 'utf8')).toBe(types)
  })

  it('writes a burst of changes a few times, not once per icon', async () => {
    const manager = createBurstManager()
    await manager.updateAll()
    const generate = vi.spyOn(Styles.prototype, 'generate')

    for (const name of names)
      await fsp.writeFile(iconPath(name), icon('blue'), 'utf8')
    await Promise.all(names.map(name => manager.update(iconPath(name), 'update')))

    expect(generate.mock.calls.length).toBeLessThanOrEqual(3)
    const styles = await fsp.readFile(burstStyles, 'utf8')
    for (const name of names)
      expect(styles).toContain(`.sprite-${name}-blue`)
  })

  it('keeps a deleted icon out of the files when it races an update', async () => {
    const manager = createBurstManager()
    await manager.updateAll()

    await fsp.writeFile(iconPath('icon-0'), icon('blue'), 'utf8')
    await Promise.all([
      manager.update(iconPath('icon-0'), 'update'),
      manager.delete(iconPath('icon-1')),
    ])

    const styles = await fsp.readFile(burstStyles, 'utf8')
    const types = await fsp.readFile(burstTypes, 'utf8')
    expect(styles).toContain('.sprite-icon-0-blue')
    expect(styles).not.toContain('icon-1')
    expect(types).not.toContain('icon-1')
  })
})
