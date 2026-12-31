import type { UserOptions } from '../src/types'
import { chromium } from 'playwright'
import { describe, expect, it } from 'vitest'
import { buildVite } from './helpers/build'

// two icons whose gradient shares the id `g`, as in the report
async function buildSpritemap(name: string, options: UserOptions): Promise<string> {
  const result = await buildVite({
    name: `inner_ids_${name}`,
    path: './fixtures/basic/ids/*.svg',
    options,
  })
  if (!('output' in result))
    throw new Error('expected a build output')

  const asset = result.output.find(chunk => chunk.fileName.endsWith('.svg'))
  return asset && 'source' in asset
    ? String(asset.source)
    : ''
}

describe('inner ids (#142)', () => {
  // an optimizer shortens every icon's ids to `a` on its own, which collided
  // even icons that started with distinct ones
  it.each([
    [
      'none',
      { svgo: false, oxvg: false },
    ],
    [
      'svgo',
      { svgo: true },
    ],
    [
      'oxvg',
      { svgo: false, oxvg: true },
    ],
  ] as const)('scopes each icon\'s ids to its symbol (optimizer: %s)', async (name, options) => {
    const spritemap = await buildSpritemap(name, options)

    for (const icon of ['blue', 'red']) {
      const symbol = spritemap.match(new RegExp(`<symbol[^>]* id="sprite-${icon}"[^>]*>.*?</symbol>`))?.[0] ?? ''
      const ids = [
        ...symbol.matchAll(/<(?!symbol)[^>]* id="([^"]+)"/g),
      ].map(match => match[1])
      const references = [
        ...symbol.matchAll(/url\(#([^)]+)\)/g),
      ].map(match => match[1])

      expect(ids).toHaveLength(1)
      expect(ids[0]).toMatch(new RegExp(`^sprite-${icon}__`))
      expect(references).toEqual(ids)
    }
  })

  it('renders each sprite with its own gradient', async () => {
    const spritemap = await buildSpritemap('render', { svgo: false, oxvg: false })
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage()
      const colors = await page.evaluate(async (spritemap) => {
        const url = URL.createObjectURL(new Blob([spritemap], { type: 'image/svg+xml' }))
        const color = async (name: string) => {
          const image = new Image()
          image.src = `${url}#sprite-${name}-view`
          await image.decode()
          const canvas = Object.assign(document.createElement('canvas'), { width: 10, height: 10 })
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0, 10, 10)
          return [
            ...context.getImageData(5, 5, 1, 1).data,
          ].slice(0, 3).join(',')
        }
        return { blue: await color('blue'), red: await color('red') }
      }, spritemap)

      expect(colors).toEqual({ blue: '0,0,255', red: '255,0,0' })
    }
    finally {
      await browser.close()
    }
  })
})
