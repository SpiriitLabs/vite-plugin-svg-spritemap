import type { Glob } from '../src/types'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { glob } from 'tinyglobby'
import { normalizePath } from 'vite'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createGlobFilter } from '../src/helpers/glob'

const onWindows = process.platform === 'win32'

const FILES = [
  'icons/a.svg',
  'icons/legacy-b.svg',
  'icons/(ui)/c.svg',
  'icons/[id]/d.svg',
  'icons/{x}/e.svg',
  'icons/ui/f.svg',
  'icons/.hidden.svg',
  'icons/.draft/h.svg',
  '.brand/i.svg',
  '.brand/.draft/j.svg',
  'other/g.svg',
  // Windows refuses these characters in a file name
  ...(onWindows
    ? []
    : [
        'posix/a?.svg',
        'posix/ab.svg',
        'posix/b*.svg',
        'posix/c|d.svg',
      ]),
]

describe('createGlobFilter', () => {
  let root: string

  beforeAll(async () => {
    const dir = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'svg-spritemap-glob-')))
    // Characters a glob reads, in a folder the user did not write in the pattern
    root = normalizePath(join(dir, 'app (copy) [1]'))
    await Promise.all(FILES.map(async (file) => {
      await fs.mkdir(dirname(join(root, file)), { recursive: true })
      await fs.writeFile(join(root, file), '')
    }))
    return () => fs.rm(dir, { recursive: true, force: true })
  })

  async function expectSameAsScan(pattern: Glob, expected: string[]): Promise<void> {
    const scanned = await glob(pattern, { cwd: root })
    expect(scanned.sort()).toEqual([...expected].sort())

    const isMatch = createGlobFilter(pattern, root)
    expect(FILES.filter(file => isMatch(`${root}/${file}`)).sort()).toEqual(scanned)
  }

  it.each<[string, Glob, string[]]>([
    [
      'a relative glob',
      './icons/*.svg',
      ['icons/a.svg', 'icons/legacy-b.svg'],
    ],
    [
      'a leading **',
      '**/c.svg',
      ['icons/(ui)/c.svg'],
    ],
    [
      'a negated glob',
      ['icons/*.svg', '!**/legacy-*.svg'],
      ['icons/a.svg'],
    ],
    [
      'a folder, for all it holds',
      './icons/ui/',
      ['icons/ui/f.svg'],
    ],
    [
      'a negated folder',
      ['icons/*/*.svg', '!icons/ui', '!./icons/\\[id\\]/'],
      ['icons/(ui)/c.svg', 'icons/{x}/e.svg'],
    ],
    [
      'nothing but a negated glob',
      ['!icons/*.svg'],
      [],
    ],
    [
      'an extglob',
      'icons/!(legacy)*/f.svg',
      ['icons/ui/f.svg'],
    ],
    [
      'escaped parentheses',
      'icons/\\(ui\\)/*.svg',
      ['icons/(ui)/c.svg'],
    ],
    [
      'escaped brackets',
      './icons/\\[id\\]/*.svg',
      ['icons/[id]/d.svg'],
    ],
    [
      'escaped braces',
      'icons/\\{x\\}/*.svg',
      ['icons/{x}/e.svg'],
    ],
    [
      'a negated escaped glob',
      ['icons/*/*.svg', '!icons/\\(ui\\)/**'],
      ['icons/[id]/d.svg', 'icons/{x}/e.svg', 'icons/ui/f.svg'],
    ],
    [
      'hidden files under a **',
      'icons/ui/**/*.svg',
      ['icons/ui/f.svg'],
    ],
    [
      'a hidden folder the glob names',
      '.brand/**/*.svg',
      ['.brand/i.svg'],
    ],
    [
      'a hidden file the glob names',
      'icons/.*.svg',
      ['icons/.hidden.svg'],
    ],
    [
      'an empty glob',
      '',
      [],
    ],
    [
      'an empty glob among others',
      ['', 'icons/*.svg'],
      ['icons/a.svg', 'icons/legacy-b.svg'],
    ],
    [
      'an empty negated glob',
      ['icons/*.svg', '!'],
      ['icons/a.svg', 'icons/legacy-b.svg'],
    ],
  ])('keeps the files the first scan does with %s', (_label, pattern, expected) => expectSameAsScan(pattern, expected))

  it.skipIf(onWindows).each<[string, Glob, string[]]>([
    [
      'an escaped question mark',
      'posix/a\\?.svg',
      ['posix/a?.svg'],
    ],
    [
      'an escaped star',
      'posix/b\\*.svg',
      ['posix/b*.svg'],
    ],
    [
      'an escaped pipe',
      'posix/c\\|d.svg',
      ['posix/c|d.svg'],
    ],
    [
      'a negated escaped question mark',
      ['posix/a*.svg', '!posix/a\\?.svg'],
      ['posix/ab.svg'],
    ],
    [
      'the separators of a Windows path',
      'icons\\ui\\*.svg',
      [],
    ],
  ])('keeps the files the first scan does with %s, outside Windows', (_label, pattern, expected) => expectSameAsScan(pattern, expected))

  it('matches hidden files too when asked', () => {
    const isMatch = createGlobFilter('icons/**/*.svg', root, { dot: true })
    expect(isMatch(`${root}/icons/.hidden.svg`)).toBe(true)
    expect(isMatch(`${root}/icons/.draft/h.svg`)).toBe(true)
  })

  it('reads the separators of a Windows path on Windows', () => {
    const platform = vi.spyOn(process, 'platform', 'get').mockReturnValue('win32')
    try {
      expect(createGlobFilter('icons\\ui\\*.svg', root)(`${root}/icons/ui/f.svg`)).toBe(true)
      expect(createGlobFilter('icons\\\\(ui\\)\\*.svg', root)(`${root}/icons/(ui)/c.svg`)).toBe(true)
    }
    finally {
      platform.mockRestore()
    }
  })
})
