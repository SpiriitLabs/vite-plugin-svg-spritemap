import type {
  Options,
  OptionsOutput,
  OptionsRoute,
  OptionsStyles,
  OptionsStylesNames,
  OptionsStylesSizes,
  OptionsTypes,
  OptionsVariables,
  SpritemapGenerator,
  StylesCallback,
  StylesCallbackContext,
  StylesInclude,
  StylesLang,
  SvgDataUriMapObject,
  SvgMapObject,
  SvgVariables,
  TypesConfig,
  TypesOptions,
  UserOptions,
  VariablesSpritemapMode,
} from '../src/index'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { normalizePath } from 'vite'
import { describe, expect, expectTypeOf, it } from 'vitest'
import VitePluginSvgSpritemap from '../src/index'

/** Imported from the entry point as a consumer does: a dropped export fails `pnpm typecheck` here. */
describe('public types', () => {
  it('types a config the way a consumer writes one', () => {
    const options: UserOptions = {
      prefix: 'icon-',
      variables: { spritemap: 'resolve' },
      types: {
        filename: 'src/spritemap.d.ts',
        groups: { Ui: './icons/ui/*.svg' },
      },
      styles: {
        filename: 'src/spritemap.scss',
        include: ['data', 'mixin'],
        names: { variables: 'themes' },
        sizes: { unit: 'rem', base: 16 },
      },
    }

    expect(options.prefix).toBe('icon-')
  })

  // inline they infer, extracted to a named function they do not
  it('types an extracted styles.callback and idify', () => {
    const callback: StylesCallback = ctx =>
      ctx.createSpritemap(svg => `${svg.id}${svg.svgDataUriTemplate ?? ''}`)

    const idify = (name: string, svg: Omit<SvgMapObject, 'id'>): string =>
      `${name}-${svg.viewBox.join('-')}${svg.variables ? '-themed' : ''}`

    const options: UserOptions = {
      styles: { filename: 'a.scss', callback },
      idify,
    }

    expect(typeof options.idify).toBe('function')
  })

  it('exposes the enum-like options as closed unions', () => {
    expectTypeOf<VariablesSpritemapMode>().toEqualTypeOf<'preserve' | 'resolve'>()
    expectTypeOf<StylesLang>().toEqualTypeOf<'less' | 'scss' | 'styl' | 'css'>()
    expectTypeOf<StylesInclude>().toEqualTypeOf<'data' | 'mixin' | 'bg' | 'mask' | 'bg-frag'>()
    expectTypeOf<OptionsVariables['spritemap']>().toEqualTypeOf<VariablesSpritemapMode>()
    expectTypeOf<OptionsOutput['hrefAttribute']>().toEqualTypeOf<'xlink:href' | 'href' | 'both'>()
  })

  it('reaches the remaining resolved shapes by name', () => {
    expectTypeOf<Options['styles']>().toEqualTypeOf<OptionsStyles | false>()
    expectTypeOf<Options['route']>().toEqualTypeOf<OptionsRoute>()
    expectTypeOf<Options['types']>().toEqualTypeOf<OptionsTypes | false>()
    expectTypeOf<OptionsStyles['names']>().toEqualTypeOf<OptionsStylesNames>()
    expectTypeOf<OptionsStyles['sizes']>().toEqualTypeOf<OptionsStylesSizes>()
    expectTypeOf<SvgMapObject['variables']>().toEqualTypeOf<SvgVariables | undefined>()
    expectTypeOf<TypesOptions>().toEqualTypeOf<TypesConfig | string | false>()
    expectTypeOf<OptionsStyles['callback']>().toEqualTypeOf<StylesCallback | undefined>()
    expectTypeOf<StylesCallbackContext['createSpritemap']>()
      .toEqualTypeOf<(generator: SpritemapGenerator) => string>()
    expectTypeOf<SpritemapGenerator>()
      .toEqualTypeOf<(svg: SvgDataUriMapObject, isLast: boolean) => string>()

    expect(true).toBe(true)
  })

  it('types the icons pattern and the types.groups globs as strings', () => {
    expectTypeOf(VitePluginSvgSpritemap).parameter(0).toEqualTypeOf<string | string[]>()
    expectTypeOf<NonNullable<TypesConfig['groups']>>().toEqualTypeOf<Record<string, string | string[]>>()
    // @ts-expect-error a pattern is a string or an array of strings
    expectTypeOf(VitePluginSvgSpritemap).toBeCallableWith(42)

    expect(true).toBe(true)
  })

  // a whole program over src and the vite types, slow on a loaded machine
  it('rejects a wrong pattern in a project without @types/picomatch', { timeout: 60_000 }, () => {
    const configPath = fileURLToPath(new URL('../tsconfig.json', import.meta.url))
    const consumer = normalizePath(fileURLToPath(new URL('./consumer.ts', import.meta.url)))
    const source = `import VitePluginSvgSpritemap from '../src/index'
VitePluginSvgSpritemap(42)
VitePluginSvgSpritemap('icons/*.svg', { types: { filename: 'icons.d.ts', groups: { Ui: 42 } } })
`
    const config = ts.getParsedCommandLineOfConfigFile(configPath, {
      noEmit: true,
      rootDir: undefined,
      types: ['node'],
    }, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => {},
    })!
    const host = ts.createCompilerHost(config.options)
    const hidden = (path: string): boolean => path.includes('/@types/picomatch')
    const { fileExists, directoryExists, getSourceFile } = host
    host.fileExists = path => path === consumer || (!hidden(path) && fileExists(path))
    host.directoryExists = path => !hidden(path) && (directoryExists?.(path) ?? true)
    host.getSourceFile = (path, ...rest) => path === consumer
      ? ts.createSourceFile(path, source, ts.ScriptTarget.ES2020)
      : getSourceFile(path, ...rest)

    const picomatch = ts.resolveModuleName('picomatch', consumer, config.options, host).resolvedModule
    expect(picomatch?.resolvedFileName ?? '').not.toMatch(/\.d\.ts$/)

    const program = ts.createProgram([consumer], config.options, host)
    const codes = ts.getPreEmitDiagnostics(program, program.getSourceFile(consumer)).map(d => d.code)

    // TS2345: argument not assignable, TS2322: property not assignable
    expect(codes).toEqual([2345, 2322])
  })
})
