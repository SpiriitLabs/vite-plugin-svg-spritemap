import type { StylesLang } from '../src/types'
import { promises as fs } from 'node:fs'
import less from 'less'
import * as sass from 'sass'
import stylus from 'stylus'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildVite } from './helpers/build'
import { getPath } from './helpers/path'

const NAMES_GLOB = './fixtures/basic/names/*.svg'
const UNUSUAL = ['a.b', 'it\'s', 'my icon']

async function generate(name: string, lang: StylesLang) {
  const styles = getPath(`./fixtures/basic/styles/names_${name}.${lang}`)
  const types = getPath(`./fixtures/basic/types/names_${name}.d.ts`)
  await buildVite({
    name: `names_${name}`,
    path: NAMES_GLOB,
    options: {
      svgo: false,
      oxvg: false,
      styles,
      types,
    },
  })
  return {
    styles: await fs.readFile(styles, 'utf8'),
    types: await fs.readFile(types, 'utf8'),
  }
}

function warnings(spy: ReturnType<typeof vi.spyOn>): string[] {
  return spy.mock.calls.flat().map(String).filter((message: string) => message.includes('has the id'))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('icon ids outside letters, digits, - and _', () => {
  it('compiles the scss and reaches every icon through the mixin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styles } = await generate('scss', 'scss')

    const css = sass.compileString(`${styles}
.quote { @include sprite("it's"); }
.space { @include sprite('my icon'); }
.dot { @include sprite('a.b'); }`).css

    expect(css).toMatch(/\.quote \{\s*background: url\("data:image\/svg\+xml/)
    expect(css).toMatch(/\.space \{\s*background: url/)
    expect(css).toMatch(/\.dot \{\s*background: url/)
  })

  it('compiles the styl and reaches every icon through the mixin', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styles } = await generate('styl', 'styl')

    // tabs, as the template indents with them
    const css = stylus.render([
      styles,
      '.quote',
      '\tsprite("it\'s")',
      '.space',
      '\tsprite(\'my icon\')',
      '.dot',
      '\tsprite(\'a.b\')',
    ].join('\n'))

    expect(css).toMatch(/\.quote \{\s*background: url\("data:image\/svg\+xml/)
    expect(css).toMatch(/\.space \{\s*background: url/)
    expect(css).toMatch(/\.dot \{\s*background: url/)
  })

  // Stylus has no escape in a string, so a prefix holding both quotes cannot be written
  it('keeps the styl compiling with a prefix holding both quotes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const styles = getPath('./fixtures/basic/styles/names_prefix.styl')
    await buildVite({
      name: 'names_prefix',
      path: NAMES_GLOB,
      options: {
        svgo: false,
        oxvg: false,
        styles,
        prefix: 'a\'b"-',
      },
    })
    const generated = await fs.readFile(styles, 'utf8')

    expect(generated).toContain('$sprites-prefix = \'\'')
    expect(() => stylus.render(generated)).not.toThrow()
  })

  it('leaves out of the less the ids less cannot reference, and warns about them', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styles } = await generate('less', 'less')

    const { css } = await less.render(`${styles}
.ok { .sprite('ok'); }`)

    expect(css).toMatch(/\.ok \{\s*background: url\("data:image\/svg\+xml/)
    for (const id of UNUSUAL)
      expect(styles).not.toContain(`@${id}`)
    expect(warnings(spy).filter(message => message.includes('left out of the less stylesheet'))).toHaveLength(3)
  })

  it('escapes the css selectors', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { styles } = await generate('css', 'css')

    expect(styles).toContain('.sprite-a\\.b {')
    expect(styles).toContain('.sprite-it\\\'s {')
    expect(styles).toContain('.sprite-my\\ icon {')
    expect(styles).toContain('.sprite-ok {')
  })

  it('writes types that parse, with the ids escaped', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { types } = await generate('types', 'css')

    const { diagnostics } = ts.transpileModule(types, { reportDiagnostics: true, fileName: 'icons.ts' })
    expect(diagnostics).toEqual([])
    expect(types).toContain('export type Icons = \'a.b\' | \'it\\\'s\' | \'my icon\' | \'ok\';')
  })

  it('warns once per unusual id, not for a plain one', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await generate('warnings', 'scss')

    const logged = warnings(spy)
    expect(logged).toHaveLength(UNUSUAL.length)
    for (const id of UNUSUAL)
      expect(logged.some(message => message.includes(`"${id}"`) && message.includes('idify'))).toBe(true)
    expect(logged.some(message => message.includes('"ok"'))).toBe(false)
    expect(logged.some(message => message.includes('left out'))).toBe(false)
  })
})
