import { describe, expect, it } from 'vitest'
import {
  createIdFilterRegExp,
  createRouteFilterRegExp,
  createRouteImportRegExp,
  createRouteModuleRegExp,
  createRouteRegExp,
} from '../src/helpers/routeRegExp'
import VitePluginSvgSpritemap from '../src/index'
import { buildVite } from './helpers/build'

const ROUTE = '/__spritemap'
// The options the build transform passes (build.ts)
const buildOpts = { dot: true, numbered: false } as const

describe('createRouteRegExp', () => {
  const siblingRoutes = [
    `${ROUTE}-docs`,
    `${ROUTE}-flags`,
    `${ROUTE}x`,
    `${ROUTE}_alt`,
  ]

  it('is global, so replace() rewrites every occurrence', () => {
    expect(createRouteRegExp(ROUTE).global).toBe(true)
    expect(`${ROUTE}#a and ${ROUTE}#b`.replace(createRouteRegExp(ROUTE), 'X'))
      .toBe('X#a and X#b')
  })

  it('matches every real reference form', () => {
    const cases: [string, string][] = [
      [ROUTE, 'X'],
      [`${ROUTE}#sprite-vite`, 'X#sprite-vite'],
      [`${ROUTE}?v=1`, 'X?v=1'],
      [`<use xlink:href="${ROUTE}#a"></use>`, '<use xlink:href="X#a"></use>'],
      [`url(${ROUTE}#a)`, 'url(X#a)'],
      [`background: url("${ROUTE}#a") no-repeat`, 'background: url("X#a") no-repeat'],
    ]
    for (const [input, expected] of cases)
      expect(input.replace(createRouteRegExp(ROUTE), 'X')).toBe(expected)
  })

  it('does not match inside a longer path segment', () => {
    const svelteId = 'svelte/internal/flags/async'
    expect(createRouteRegExp('/fla', buildOpts).test(svelteId)).toBe(false)
    // the rewrite that used to corrupt the specifier is now a no-op
    expect(svelteId.replace(createRouteRegExp('/fla', buildOpts), '/assets/sprite.svg'))
      .toBe(svelteId)
  })

  it('does not match a sibling route sharing the prefix', () => {
    for (const sibling of siblingRoutes) {
      expect(createRouteRegExp(ROUTE).test(sibling)).toBe(false)
      expect(createRouteRegExp(ROUTE, buildOpts).test(sibling)).toBe(false)
    }
  })

  it('does not match an asset nested under the route', () => {
    expect(createRouteRegExp('/icons', buildOpts).test('/icons/foo.png')).toBe(false)
  })

  // The mirror of the trailing boundary: a route must not start inside an
  // identifier either. `virtual:spritemap/__flags` (#135) holds `/__flags`, and
  // rewriting it there corrupted the specifier exactly as #97 did
  it('does not match when it starts inside a longer identifier', () => {
    const cases = [
      ['/__flags', 'virtual:spritemap/__flags'],
      [ROUTE, `src${ROUTE}`],
      [ROUTE, `assets${ROUTE}`],
      ['/icons', 'my/icons'],
    ]
    for (const [route, input] of cases) {
      expect(createRouteRegExp(route).test(input)).toBe(false)
      expect(createRouteRegExp(route, buildOpts).test(input)).toBe(false)
      expect(input.replace(createRouteRegExp(route, buildOpts), 'X')).toBe(input)
    }
  })

  // Guard: the delimiters a real reference actually sits behind still match
  it('still matches a reference behind any real delimiter', () => {
    for (const before of ['"', '\'', '(', '=', ' ', '', '}'])
      expect(createRouteRegExp(ROUTE).test(`${before}${ROUTE}`)).toBe(true)
  })

  it('does not match the already-hashed dev route', () => {
    expect(createRouteRegExp(ROUTE).test(`${ROUTE}__a1b2c3`)).toBe(false)
  })

  describe('dot', () => {
    it('swallows the leading dot by default', () => {
      expect(`.${ROUTE}#a`.replace(createRouteRegExp(ROUTE), 'X')).toBe('X#a')
    })

    it('keeps the leading dot when disabled', () => {
      expect(`.${ROUTE}#a`.replace(createRouteRegExp(ROUTE, { dot: false }), 'X'))
        .toBe('.X#a')
    })
  })

  describe('numbered', () => {
    it('consumes the legacy suffix by default', () => {
      expect(`${ROUTE}-123#a`.replace(createRouteRegExp(ROUTE), 'X')).toBe('X#a')
    })

    it('leaves the legacy suffix alone when disabled', () => {
      expect(createRouteRegExp(ROUTE, { numbered: false }).test(`${ROUTE}-123`)).toBe(false)
    })

    it('does not treat a non-numeric suffix as the legacy one', () => {
      expect(createRouteRegExp(ROUTE).test(`${ROUTE}-abc`)).toBe(false)
    })
  })

  it('treats regex metacharacters in the route literally', () => {
    expect(createRouteRegExp('/icons.svg').test('/icons.svg')).toBe(true)
    expect(createRouteRegExp('/icons.svg').test('/iconsXsvg')).toBe(false)
    expect(createRouteRegExp('/a+b').test('/a+b')).toBe(true)
    expect(createRouteRegExp('/a+b').test('/aab')).toBe(false)
  })
})

describe('createRouteImportRegExp', () => {
  const routeIds = [
    ROUTE,
    `${ROUTE}#sprite-vite`,
    `${ROUTE}?v=1`,
    `${ROUTE}?v=1#a`,
    `.${ROUTE}#a`,
  ]
  const lookalikeIds = [
    'svelte/internal/flags/async',
    `${ROUTE}-docs`,
    `${ROUTE}x`,
    `${ROUTE}/nested.png`,
    `src${ROUTE}`,
    'other-module',
  ]

  it('is not global, so repeated test() calls are stable', () => {
    const re = createRouteImportRegExp(ROUTE)
    expect(re.global).toBe(false)
    expect(re.test(ROUTE)).toBe(true)
    expect(re.test(ROUTE)).toBe(true)
  })

  it('matches a specifier that is the route', () => {
    for (const id of routeIds)
      expect(createRouteImportRegExp(ROUTE).test(id)).toBe(true)
  })

  it('rejects anything that merely contains the route', () => {
    for (const id of lookalikeIds)
      expect(createRouteImportRegExp(ROUTE).test(id)).toBe(false)
  })

  it('treats regex metacharacters in the route literally', () => {
    expect(createRouteImportRegExp('/icons.svg').test('/icons.svg')).toBe(true)
    expect(createRouteImportRegExp('/icons.svg').test('/iconsXsvg')).toBe(false)
  })
})

describe('createRouteModuleRegExp', () => {
  const moduleIds = [
    ROUTE,
    `.${ROUTE}`,
    `${ROUTE}__a1b2c3`,
    `${ROUTE}__1a2b3c4d`,
  ]
  const lookalikeIds = [
    `${ROUTE}-docs`,
    `${ROUTE}x`,
    `${ROUTE}/nested.png`,
    `src${ROUTE}`,
    'svelte/internal/flags/async',
    'other-module',
  ]

  it('is not global, so repeated test() calls are stable', () => {
    const re = createRouteModuleRegExp(ROUTE)
    expect(re.global).toBe(false)
    expect(re.test(ROUTE)).toBe(true)
    expect(re.test(ROUTE)).toBe(true)
  })

  it('matches the route and the form the dev rewriting leaves behind', () => {
    for (const id of moduleIds)
      expect(createRouteModuleRegExp(ROUTE).test(id)).toBe(true)
  })

  it('rejects anything that merely contains the route', () => {
    for (const id of lookalikeIds)
      expect(createRouteModuleRegExp(ROUTE).test(id)).toBe(false)
  })

  // A url cannot carry one, so such a specifier is left to the existing paths
  // rather than silently resolved to a module that drops it
  it('rejects a specifier carrying a query or a fragment', () => {
    expect(createRouteModuleRegExp(ROUTE).test(`${ROUTE}#sprite-vite`)).toBe(false)
    expect(createRouteModuleRegExp(ROUTE).test(`${ROUTE}?v=1`)).toBe(false)
  })

  it('treats regex metacharacters in the route literally', () => {
    expect(createRouteModuleRegExp('/icons.svg').test('/icons.svg')).toBe(true)
    expect(createRouteModuleRegExp('/icons.svg').test('/iconsXsvg')).toBe(false)
  })
})

describe('createRouteFilterRegExp', () => {
  const modulesUsingRoute = [
    `export const href = '${ROUTE}#sprite-vite'`,
    `.icon { background: url("${ROUTE}#a"); }`,
    ROUTE,
  ]

  it('is not global, so repeated test() calls are stable', () => {
    // build.ts stores this one and calls test() per module
    const re = createRouteFilterRegExp(ROUTE)
    expect(re.global).toBe(false)
    expect(re.test(`href="${ROUTE}#a"`)).toBe(true)
    expect(re.test(`href="${ROUTE}#a"`)).toBe(true)
  })

  it('matches the route anywhere in a module', () => {
    for (const code of modulesUsingRoute)
      expect(createRouteFilterRegExp(ROUTE).test(code)).toBe(true)
  })

  it('stays deliberately loose, unlike the rewriting regexes', () => {
    // Only gates whether a rewrite is attempted, so over-matching is harmless
    expect(createRouteFilterRegExp(ROUTE).test(`${ROUTE}-docs`)).toBe(true)
    expect(createRouteFilterRegExp('/fla').test('svelte/internal/flags/async')).toBe(true)
  })

  it('does not match unrelated code', () => {
    expect(createRouteFilterRegExp(ROUTE).test('export const a = 1')).toBe(false)
  })

  it('treats regex metacharacters in the route literally', () => {
    expect(createRouteFilterRegExp('/icons.svg').test('/iconsXsvg')).toBe(false)
  })
})

// One build only: the regexes themselves are unit-tested above, so this just
// pins that `build.ts` feeds route.url through `createRouteImportRegExp`.
// Every buildVite() also parses the shared fixture CSS, which other suites
// rewrite concurrently, so extra builds here buy flakiness rather than cover.
describe('rollup external wiring', () => {
  it('externalizes the route but not unrelated modules', async () => {
    let external: unknown

    await buildVite({
      name: 'route_regexp_external',
      options: { route: '/fla', output: true },
      viteConfig: {
        plugins: [
          {
            name: 'read-config',
            configResolved(config) {
              external = config.build.rollupOptions.external
            },
          },
        ],
      },
    })

    expect(external).toBeInstanceOf(RegExp)
    const re = external as RegExp
    expect(re.test('/fla')).toBe(true)
    expect(re.test('/fla#sprite-vite')).toBe(true)
    expect(re.test('svelte/internal/flags/async')).toBe(false)
    expect(re.test('/flags')).toBe(false)
  })
})

describe('createIdFilterRegExp', () => {
  it('matches the id alone, its characters taken literally', () => {
    const filter = createIdFilterRegExp('/@vite-plugin-svg-spritemap/url/__spritemap.v2')
    expect(filter.test('/@vite-plugin-svg-spritemap/url/__spritemap.v2')).toBe(true)
    expect(filter.test('/@vite-plugin-svg-spritemap/url/__spritemapxv2')).toBe(false)
    expect(filter.test('/@vite-plugin-svg-spritemap/url/__spritemap.v2?url')).toBe(false)
    expect(filter.test('C:/@vite-plugin-svg-spritemap/url/__spritemap.v2')).toBe(false)
  })

  // A bare string is a path glob to Rolldown, which never matches a virtual id
  // on Windows: the build failed there with UNLOADABLE_DEPENDENCY
  it('leaves no hook filtering ids on a bare string', () => {
    const ids = VitePluginSvgSpritemap('./icons/*.svg').flatMap(plugin =>
      (['resolveId', 'load', 'transform'] as const).flatMap((hook) => {
        const value = plugin[hook]
        const filter = typeof value === 'object' && value !== null && 'filter' in value
          ? value.filter
          : undefined
        return [filter?.id].flat().filter(id => typeof id !== 'undefined')
      }))

    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids)
      expect(id).toBeInstanceOf(RegExp)
  })
})
