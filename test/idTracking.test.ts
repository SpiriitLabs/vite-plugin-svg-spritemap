import type { ResolvedConfig } from 'vite'
import type { UserOptions } from '../src/types'
import { promises as fsp } from 'node:fs'
import { createLogger } from 'vite'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { SVGManager } from '../src/core/svgManager'
import { createOptions } from '../src/helpers/options'
import { getPath } from './helpers/path'

const root = getPath('./fixtures/id-tracking')

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h1v1H0z"/></svg>'

// One directory per test, so a manager never sees another test's files
let seeded = 0
async function seed(names: string[]): Promise<string> {
  const dir = `${root}/svg-${seeded++}`
  for (const name of names) {
    await fsp.mkdir(`${dir}/${name}`.replace(/\/[^/]+$/, ''), { recursive: true })
    await fsp.writeFile(`${dir}/${name}.svg`, svg, 'utf8')
  }
  return dir
}

function createManager(dir: string, overrides: UserOptions = {}) {
  // Only `root` and `logger` are ever read
  const config = {
    root,
    logger: createLogger('silent'),
  } as unknown as ResolvedConfig

  const { options } = createOptions({ svgo: false, oxvg: false, ...overrides })

  return {
    manager: new SVGManager(`${dir}/**/*.svg`, options, config, '/__spritemap'),
    logger: config.logger,
  }
}

afterAll(async () => {
  await fsp.rm(root, { recursive: true, force: true })
})

describe('duplicate id tracking', () => {
  it('keeps an id claimed while another file still uses it', async () => {
    // both resolve to the id `a`
    const dir = await seed(['a', 'nested/a'])
    const { manager, logger } = createManager(dir)
    await manager.updateAll()

    await manager.delete(`${dir}/nested/a.svg`)

    const spy = vi.spyOn(logger, 'warn')
    await manager.update(`${dir}/nested/a.svg`)

    expect(spy).toHaveBeenCalledWith(expect.stringContaining('have the same id (a)'))
  })

  it('frees an id once no file uses it', async () => {
    const dir = await seed(['a', 'nested/a'])
    const { manager, logger } = createManager(dir)
    await manager.updateAll()

    await manager.delete(`${dir}/a.svg`)
    await manager.delete(`${dir}/nested/a.svg`)

    const spy = vi.spyOn(logger, 'warn')
    await manager.update(`${dir}/a.svg`)

    expect(spy).not.toHaveBeenCalled()
  })

  it('keeps the first file by path whatever order the files come in', async () => {
    const dir = await seed(['b/arrow', 'a/arrow', 'c/arrow'])
    const { manager, logger } = createManager(dir)
    const spy = vi.spyOn(logger, 'warn')

    await manager.update(`${dir}/c/arrow.svg`)
    await manager.update(`${dir}/b/arrow.svg`)
    expect([
      ...manager.svgs.keys(),
    ]).toEqual([`${dir}/b/arrow.svg`])

    await manager.update(`${dir}/a/arrow.svg`)
    expect([
      ...manager.svgs.keys(),
    ]).toEqual([`${dir}/a/arrow.svg`])
    expect(manager.has(`${dir}/c/arrow.svg`)).toBe(true)
    expect(manager.iconFor(`${dir}/c/arrow.svg`)?.filePath).toBe(`${dir}/a/arrow.svg`)
    expect(manager.iconFor(`${dir}/missing.svg`)).toBeUndefined()
    expect(manager.spritemap.match(/<symbol/g)).toHaveLength(1)

    expect(spy).toHaveBeenLastCalledWith(expect.stringContaining(
      `Sprites '${dir}/a/arrow.svg', '${dir}/b/arrow.svg', '${dir}/c/arrow.svg' have the same id (arrow). Only the first by path, '${dir}/a/arrow.svg', is kept: give the others their own id with \`idify\`.`,
    ))

    await manager.delete(`${dir}/a/arrow.svg`)
    expect([
      ...manager.svgs.keys(),
    ]).toEqual([`${dir}/b/arrow.svg`])
  })

  it('warns once per set of files sharing an id', async () => {
    const dir = await seed(['a/arrow', 'b/arrow', 'c/arrow'])
    const { manager, logger } = createManager(dir)
    const spy = vi.spyOn(logger, 'warn')

    await manager.updateAll()
    expect(spy).toHaveBeenCalledTimes(1)

    await manager.update(`${dir}/b/arrow.svg`)
    expect(spy).toHaveBeenCalledTimes(1)

    await manager.delete(`${dir}/c/arrow.svg`)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenLastCalledWith(expect.not.stringContaining('c/arrow.svg'))

    await manager.delete(`${dir}/b/arrow.svg`)
    await manager.update(`${dir}/b/arrow.svg`)
    expect(spy).toHaveBeenCalledTimes(3)
  })

  it('releases the previous id when a file resolves to a new one', async () => {
    const dir = await seed(['a', 'b'])
    let renamed = false
    // `a` starts as `one` then becomes `two`; `b` always wants `one`
    const { manager, logger } = createManager(dir, {
      idify: name => (name === 'a' && renamed
        ? 'two'
        : 'one'),
    })

    await manager.update(`${dir}/a.svg`)
    renamed = true
    await manager.update(`${dir}/a.svg`)

    const spy = vi.spyOn(logger, 'warn')
    await manager.update(`${dir}/b.svg`)

    // `one` was given up by `a`, so `b` may take it
    expect(spy).not.toHaveBeenCalled()
    expect([
      ...manager.svgs.values(),
    ].map(item => item.id).sort()).toEqual(['one', 'two'])
  })
})
