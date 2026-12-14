import type { OptionsStyles, StylesIncludeInput, StylesLang } from '../src/types'
import { promises as fs } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { logMessage } from '../src/helpers/log'
import VitePluginSvgSpritemap from '../src/index'
import { buildVite } from './helpers/build'
import { getPath } from './helpers/path'

beforeAll(async () => {
  for (const style of ['scss', 'less', 'styl']) {
    const filename = getPath(`./fixtures/basic/styles/spritemap.${style}`)
    let exist = false
    try {
      await fs.access(filename)
      exist = true
    }
    catch {
      exist = false
    }
    if (exist)
      await fs.writeFile(filename, '')
  }
})

const styleLanguages: Array<OptionsStyles['lang']> = ['css', 'scss', 'less', 'styl']

// user input, so the deprecated `'variables'` spelling is accepted
type IncludeInput = boolean | StylesIncludeInput[]

const otherStylesIncludes: IncludeInput[] = [
  true,
  false,
  ['mixin'],
  ['mixin', 'variables'],
]

const styleIncludes: Record<OptionsStyles['lang'], IncludeInput[]> = {
  css: [
    true,
    false,
    ['bg'],
    ['bg', 'mask'],
    ['bg-frag'],
    ['bg', 'mask', 'bg-frag'],
  ],
  less: otherStylesIncludes,
  scss: otherStylesIncludes,
  styl: otherStylesIncludes,
}

describe('styles generation', () => {
  for (const style of styleLanguages) {
    it(style, async () => {
      const filename = getPath(`./fixtures/basic/styles/spritemap.${style}`)

      await buildVite({
        name: `styles_gen_string_${style}`,
        options: {
          styles: filename,
        },
      })

      const resultWithString = await fs.readFile(filename, 'utf8')
      expect(resultWithString).toMatchSnapshot()

      await buildVite({
        name: `styles_gen_obj_${style}`,
        options: {
          styles: {
            filename,
            lang: style as StylesLang,
          },
        },
      })

      const resultWithObject = await fs.readFile(filename, 'utf8')
      expect(resultWithString).toBe(resultWithObject)
    })
  }

  for (const lang in styleIncludes) {
    if (Object.hasOwn(styleIncludes, lang)) {
      const includes = styleIncludes[lang as StylesLang]
      for (const include of includes) {
        it(`include ${lang} ${JSON.stringify(include)}`, async () => {
          const includePath = Array.isArray(include)
            ? include.join('_')
            : include
          const filename = getPath(`./fixtures/basic/styles/spritemap_include_${includePath}.${lang}`)

          await buildVite({
            name: `styles_includeMixin`,
            options: {
              styles: {
                filename,
                include,
              },
            },
          })

          const resultWithString = await fs.readFile(filename, 'utf8')
          expect(resultWithString).toMatchSnapshot()
        })
      }
    }
  }

  for (const style of styleLanguages.filter(style => style !== 'css')) {
    it(`custom ${style} names`, async () => {
      const filename = getPath(`./fixtures/basic/styles/spritemap_names.${style}`)

      await buildVite({
        name: `styles_names`,
        options: {
          styles: {
            filename,
            names: {
              sprites: 'icons',
              prefix: 'icon-prefix',
              mixin: 'icon-sprite',
            },
          },
        },
      })

      const resultWithString = await fs.readFile(filename, 'utf8')
      expect(resultWithString).toMatchSnapshot()
    })
  }

  // the per-lang cache holds the raw template, so one build has to surface a
  // cache holding an already-substituted one
  it('keeps two instances of one lang on their own names', async () => {
    const first = getPath('./fixtures/basic/styles/spritemap_shared_first.scss')
    const second = getPath('./fixtures/basic/styles/spritemap_shared_second.scss')

    await buildVite({
      name: 'styles_shared',
      path: './fixtures/basic/variables/*.svg',
      options: {
        styles: { filename: first, lang: 'scss' },
      },
      viteConfig: {
        plugins: [
          VitePluginSvgSpritemap(getPath('./fixtures/basic/variables/*.svg'), {
            route: '/__second',
            styles: {
              filename: second,
              lang: 'scss',
              names: {
                prefix: 'p2',
                sprites: 's2',
                mixin: 'm2',
                variables: 'v2',
              },
            },
          }),
        ],
      },
    })

    const firstResult = await fs.readFile(first, 'utf8')
    const secondResult = await fs.readFile(second, 'utf8')

    expect(firstResult).toContain('@mixin sprite(')
    expect(firstResult).toContain('$sprites-variables: (')
    expect(firstResult).toContain('$-sprite-escapes')
    expect(firstResult).toContain('$route: \'/__spritemap\'')
    expect(firstResult).not.toContain('m2')

    expect(secondResult).toContain('@mixin m2(')
    expect(secondResult).toContain('$v2: (')
    expect(secondResult).toContain('$-m2-escapes')
    expect(secondResult).toContain('$route: \'/__second\'')
    expect(secondResult).not.toContain('@mixin sprite(')
    expect(secondResult).not.toContain('$sprites-variables')
  })

  // https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/98
  // An SVG referencing an internal `url(#id)` (filter, gradient, clip-path…)
  // must not leave a `url(...)` token in the generated data URI, otherwise
  // downstream CSS tooling (Vite's url() rewriter, Sass) treats the encoded
  // `%23id` as an asset path, corrupting the data URI and breaking compilation.
  it.each(['scss', 'less', 'styl', 'css'] as const)(
    'encodes internal url() references in data uri (%s) #98',
    async (lang) => {
      const filename = getPath(`./fixtures/basic/styles/spritemap_filter.${lang}`)

      await buildVite({
        name: `styles_filter_${lang}`,
        path: './fixtures/basic/filter/*.svg',
        options: {
          styles: {
            filename,
            lang,
            include: lang === 'css'
              ? ['bg']
              : ['data'],
          },
        },
      })

      const result = await fs.readFile(filename, 'utf8')

      // The encoded reference is present…
      expect(result).toContain('url%28%23a%29')
      // …and no raw `url(` token survives inside the data uri to be picked up
      // by a CSS url() rewriter. The data uri is always wrapped in double
      // quotes (`uri: "…"` / `url("…")`) and only uses single quotes inside,
      // so delimit on the closing double quote.
      const dataUri = result.match(/data:image\/svg\+xml,[^"]+/)?.[0] ?? ''
      expect(dataUri).not.toContain('url(')

      // The data uri still round-trips to a valid internal `url(#a)` reference.
      expect(decodeURIComponent(dataUri)).toContain('url(#a)')
    },
  )

  it('styles callback', async () => {
    const filename = getPath(`./fixtures/basic/styles/spritemap_callback.css`)

    await buildVite({
      name: `styles_callback`,
      options: {
        styles: {
          filename,
          callback: ({ content, options, createSpritemap }) => {
            let insert = ''
            insert += createSpritemap((svg) => {
              const selector = `.${options.prefix + svg.id}`
              let sprite = ''
              sprite = `${selector} {`
              sprite += `\n\tbackground: url("${svg.svgDataUri}") center no-repeat!important;`
              sprite += '\n}'
              return sprite
            })

            content = `/* Route ${options.route.name}*/ \n${insert}`
            return content
          },
        },
      },
    })

    const resultWithString = await fs.readFile(filename, 'utf8')
    expect(resultWithString).toMatchSnapshot()
  })

  it('test with warn', async () => {
    const spy = vi.spyOn(console, 'warn')
    await buildVite({
      name: `styles_gen_warn`,
      options: {
        styles: getPath('./fixtures/basic/styles/spritemap'),
      },
    })
    await buildVite({
      name: `styles_gen_warn`,
      options: {
        styles: {
          filename: getPath('./fixtures/basic/styles/spritemap'),
        },
      },
    })
    expect(spy.mock.calls).toContainEqual([
      logMessage('Invalid styles lang, fallback to css'),
    ])
  })

  for (const style of styleLanguages.filter(style => style !== 'css')) {
    it(`custom ${style} sizes with em unit`, async () => {
      const filename = getPath(`./fixtures/basic/styles/spritemap_sizes.${style}`)

      await buildVite({
        name: `styles_sizes_em_${style}`,
        options: {
          styles: {
            filename,
            sizes: {
              unit: 'em',
              base: 16,
            },
          },
        },
      })

      const resultWithString = await fs.readFile(filename, 'utf8')
      expect(resultWithString).toMatchSnapshot()
    })
  }

  for (const style of styleLanguages.filter(style => style !== 'css')) {
    it(`custom ${style} sizes with rem unit and base 10`, async () => {
      const filename = getPath(`./fixtures/basic/styles/spritemap_sizes_rem.${style}`)

      await buildVite({
        name: `styles_sizes_rem_${style}`,
        options: {
          styles: {
            filename,
            sizes: {
              unit: 'rem',
              base: 10,
            },
          },
        },
      })

      const resultWithString = await fs.readFile(filename, 'utf8')
      expect(resultWithString).toMatchSnapshot()
    })
  }

  // https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/119
  // Custom names are substituted into the mixin template. `String.replace`
  // with a string pattern reads `$$` and `$&` in the replacement as patterns,
  // so a name containing either came out corrupted.
  it.each(['scss', 'less', 'styl'] as const)(
    'substitutes custom names containing $ literally (%s) #119',
    async (lang) => {
      const filename = getPath(`./fixtures/basic/styles/spritemap_dollar.${lang}`)

      await buildVite({
        name: `styles_dollar_${lang}`,
        options: {
          styles: {
            filename,
            lang,
            include: ['mixin'],
            names: {
              // `$$` would collapse to a single `$`
              mixin: 'sprite$$mixin',
              // `$&` would expand to the matched `__prefix__` token
              prefix: 'icon$&',
            },
          },
        },
      })

      const result = await fs.readFile(filename, 'utf8')

      expect(result).toContain('sprite$$mixin')
      expect(result).toContain('icon$&')
      expect(result).not.toContain('__mixin__')
      expect(result).not.toContain('__prefix__')
    },
  )

  it('writes the callback output even when include is false #131', async () => {
    const filename = getPath('./fixtures/basic/styles/spritemap_callback_no_include.scss')

    await buildVite({
      name: 'styles_callback_no_include',
      options: {
        styles: {
          filename,
          include: false,
          callback: ({ content, createSpritemap }) => {
            // nothing is generated, so the callback owns the whole file
            expect(content).toBe('')
            return createSpritemap(svg => `// ${svg.id}`)
          },
        },
      },
    })

    const result = await fs.readFile(filename, 'utf8')

    expect(result).toContain('// spiriit')
    // still no variables and no mixin: `include: false` drops what we generate
    expect(result).not.toContain('$sprites')
    expect(result).not.toContain('@mixin')
  })

  it('skips the bg-frag styles when output.view is disabled', async () => {
    const filename = getPath('./fixtures/basic/styles/spritemap_bg-frag_no_view.css')

    await buildVite({
      name: 'styles_bg-frag_no_view',
      options: {
        output: { view: false },
        styles: {
          filename,
          lang: 'css',
          include: ['bg-frag'],
        },
      },
    })

    const result = await fs.readFile(filename, 'utf8')
    expect(result).not.toContain('-frag')
  })
})
