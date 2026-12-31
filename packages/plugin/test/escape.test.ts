import type { ResolvedConfig } from 'vite'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createLogger } from 'vite'
import { describe, expect, it, vi } from 'vitest'
import { SVGManager } from '../src/core/svgManager'
import { escapeCssIdentifier, escapeHtmlAttribute, isLessKey, needsEscaping, quote, quoteStylus } from '../src/helpers/escape'
import { createOptions } from '../src/helpers/options'
import { getPath } from './helpers/path'

describe('quote', () => {
  it.each([
    ['ok', '\'ok\''],
    ['it\'s', '\'it\\\'s\''],
    ['back\\slash', '\'back\\\\slash\''],
    ['say "hi"', '\'say "hi"\''],
  ])('quotes %s', (value, expected) => {
    expect(quote(value)).toBe(expected)
  })

  it('escapes the quote it is given', () => {
    expect(quote('say "hi"', '"')).toBe('"say \\"hi\\""')
  })
})

describe('quoteStylus', () => {
  it('picks the quote the value does not hold', () => {
    expect(quoteStylus('my icon')).toBe('\'my icon\'')
    expect(quoteStylus('it\'s')).toBe('"it\'s"')
    expect(quoteStylus('say "hi"')).toBe('\'say "hi"\'')
  })

  it('gives up on a value holding both quotes', () => {
    expect(quoteStylus('it\'s "hi"')).toBeUndefined()
  })
})

describe('escapeCssIdentifier', () => {
  it.each([
    ['sprite-ok', 'sprite-ok'],
    ['sprite-a.b', 'sprite-a\\.b'],
    ['sprite-my icon', 'sprite-my\\ icon'],
    ['sprite-it\'s', 'sprite-it\\\'s'],
    ['1', '\\31 '],
    ['-1', '-\\31 '],
    ['-', '\\-'],
    ['café', 'café'],
    ['a\u0000b', 'a�b'],
    ['a\u0001b', 'a\\1 b'],
  ])('escapes %j as %j', (value, expected) => {
    expect(escapeCssIdentifier(value)).toBe(expected)
  })
})

describe('isLessKey', () => {
  it('accepts only what a Less variable name holds', () => {
    expect(isLessKey('ok_1-a')).toBe(true)
    expect(isLessKey('a.b')).toBe(false)
    expect(isLessKey('café')).toBe(false)
  })
})

describe('escapeHtmlAttribute', () => {
  it('escapes what would end the attribute or open a tag', () => {
    expect(escapeHtmlAttribute('say "hi" & <bye>')).toBe('say &quot;hi&quot; &amp; &lt;bye>')
  })
})

describe('needsEscaping', () => {
  it('flags any character outside letters, digits, - and _', () => {
    expect(needsEscaping('ok_1-a')).toBe(false)
    expect(needsEscaping('café')).toBe(false)
    expect(needsEscaping('a.b')).toBe(true)
    expect(needsEscaping('my icon')).toBe(true)
  })
})

describe('the unusual id warning', () => {
  function createManager(styles?: string) {
    const logger = createLogger('silent')
    const config = {
      root: getPath('./fixtures/basic'),
      logger,
    } as unknown as ResolvedConfig
    const { options } = createOptions({ svgo: false, oxvg: false, styles })
    const manager = new SVGManager(getPath('./fixtures/basic/names/*.svg'), options, config, '/__spritemap')
    return {
      manager,
      warn: vi.spyOn(logger, 'warn'),
    }
  }

  it('stays silent when the same icon is saved again', async () => {
    const { manager, warn } = createManager()
    const icon = getPath('./fixtures/basic/names/a.b.svg')

    await manager.update(icon)
    await manager.update(icon)

    expect(warn.mock.calls.flat().filter(message => String(message).includes('"a.b"'))).toHaveLength(1)
  })

  it('warns again once the icon was deleted and comes back', async () => {
    const { manager, warn } = createManager()
    const icon = getPath('./fixtures/basic/names/a.b.svg')

    await manager.update(icon)
    await manager.delete(icon)
    await manager.update(icon)

    expect(warn.mock.calls.flat().filter(message => String(message).includes('"a.b"'))).toHaveLength(2)
  })

  it('names the less limit for an id less cannot hold, even one needing no escape', async () => {
    const { manager, warn } = createManager(getPath('./fixtures/basic/styles/names_warning.less'))
    const icon = getPath('./fixtures/basic/names/ok.svg')

    await manager.update(icon)
    expect(warn).not.toHaveBeenCalled()

    // `café` is a valid css identifier and ts string, only Less cannot hold it. Kept
    // out of `names/`, which other test files glob in parallel
    const dir = await fs.mkdtemp(join(tmpdir(), 'spritemap-names-'))
    const cafe = join(dir, 'café.svg')
    await fs.copyFile(icon, cafe)
    try {
      await manager.update(cafe)
    }
    finally {
      await fs.rm(dir, { recursive: true, force: true })
    }

    const [message] = warn.mock.calls.flat().map(String)
    expect(message).toContain('"café".')
    expect(message).toContain('left out of the less stylesheet')
    expect(message).not.toContain('escape')
  })
})
