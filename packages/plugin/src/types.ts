import type { SVGManager } from '@core/svgManager'
import type { Jobs as OXVGConfig } from '@oxvg/napi'
import type { Config as SvgoConfig } from 'svgo'

type WithOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export type Glob = string | string[]

export type StylesLang = 'less' | 'scss' | 'styl' | 'css'
export type StylesInclude = 'data' | 'mixin' | 'bg' | 'mask' | 'bg-frag'
/**
 * What `styles.include` accepts. `'variables'` is the pre-7.2 name of `'data'`, kept
 * as an alias: it named the declarations block before an icon could declare a
 * variable of its own, and `createOptions()` renames it.
 */
export type StylesIncludeInput = StylesInclude | 'variables'

export interface Shared {
  svgManager: SVGManager | null
  options: Options
  /**
   * Raw, base-agnostic route url (`options.route.url`).
   * Canonical token written into generated style/type artifacts and used as
   * the match pattern when rewriting urls. Identical in dev and build so the
   * generated files stay deterministic.
   */
  routeUrl: string
  /**
   * Browser-facing route url. Base-prefixed on the dev server (`serve`) so the
   * spritemap resolves through `config.base`; identical to `routeUrl` in build
   * (the build plugin applies the base itself when rewriting to the emitted
   * asset path).
   */
  routeUrlBase: string
  /**
   * Every instance of the plugin in the config, this one included, in plugin
   * order. What a page or a server has only one of (the client script, the
   * DevTools panel) is built from it, whichever instance answers.
   */
  instances: Shared[]
  /** Route name of every instance in the config, older copies of the plugin included */
  routeNames: string[]
}

export type VariablesSpritemapMode = 'preserve' | 'resolve'

export interface OptionsVariables {
  /**
   * How `var(--name, default)` values are written into the emitted spritemap.
   * - `'preserve'`: keep `var(--color, #fff)` verbatim, so any `<use>` is themable
   *   at runtime, external reference included. An `<img>`, a `background-image`
   *   and a data uri are their own document and render the default.
   * - `'resolve'`: bake each default in (`fill="#fff"`).
   *
   * Compile-time substitution in the generated stylesheet is unaffected either way.
   * @default 'preserve'
   */
  spritemap: VariablesSpritemapMode
}

export interface SvgVariables {
  /** Variable name to default value, longest name first to keep tokens distinct. */
  defaults: Record<string, string>
  /** The source code of the svg, each themable value replaced by a `___name___` token. */
  sourceTemplate: string
}

export interface SvgDataUriMapObject {
  id: string
  width: number
  height: number
  viewbox: number[]
  svgDataUri?: string
  /**
   * Same data uri with each themable value replaced by its `___name___` token,
   * for compile-time substitution. Only set when the svg has variables.
   */
  svgDataUriTemplate?: string
  /**
   * Variable name to default value. Only set when the svg has variables.
   */
  variableDefaults?: Record<string, string>
}

export interface UserOptions {
  /**
   * Take an SVGO Options object. If true, it will use the default SVGO preset, if false, it will disable SVGO optimization
   * @see https://github.com/svg/svgo#default-preset
   */
  svgo?: boolean | SvgoConfig
  /**
   * Take an OXVG Options object. If true, it will use the same configuration as the svgo option translated to OXVG jobs, if false, it will disable OXVG optimization
   * @see https://github.com/noahbald/oxvg
   */
  oxvg?: boolean | OXVGConfig
  /**
   * Output spritemap options.
   * Set as a string to change the destination of the file. You can use output filename like Rollup (doesn't support hash number).
   * Set to false to disable output generation
   * @default true
   */
  output?:
    | Partial<OptionsOutput>
    | string
    | boolean
  /**
   * Define the prefix uses for sprite id in symbol/use/view. Set to false to disable the prefix
   * @default 'sprite-'
   */
  prefix?: string | false
  /**
   * Styles generation options. Put the relative file destination or a style object.
   * @default false
   */
  styles?:
    | Omit<WithOptional<OptionsStyles, 'lang' | 'include' | 'sizes'>, 'names' | 'sizes' | 'include'> & { names?: Partial<OptionsStylesNames>, sizes?: Partial<OptionsStylesSizes>, include?: boolean | StylesIncludeInput[] }
    | string
    | false
  /**
   * Function allowing to customize the id of each symbol of the spritemap svg.
   * @default name => name
   */
  idify?: (name: string, svg: Omit<SvgMapObject, 'id'>) => string
  /**
   * Inject the SVG Spritemap inside the body on dev
   * @default false
   * @deprecated Use injectSvgOnDev instead
   */
  injectSVGOnDev?: boolean
  /**
   * Inject the SVG Spritemap inside the body on dev
   * @default false
   */
  injectSvgOnDev?: boolean
  /**
   * Change the route allowing multiple instance of the plugin
   * @default '/__spritemap'
   */
  route?: string | Partial<OptionsRoute>
  /**
   * Gutter (in pixels) between each sprite to help prevent overlap
   * @default 0
   */
  gutter?: number
  /**
   * TypeScript type generation. Put the relative file destination to enable, or false to disable.
   * You can also pass an object to additionally generate grouped types.
   * @default false
   */
  types?: TypesOptions
  /**
   * Icon variables: a `var(--name, default)` inside an svg presentation
   * attribute becomes a themable value the `scss`/`styl`/`less` mixin can
   * override at compile time, and that a `<use>` element can theme at runtime.
   * Set to false to disable extraction entirely.
   * @default { spritemap: 'preserve' }
   */
  variables?: boolean | Partial<OptionsVariables>
  /**
   * List this spritemap in the Vite DevTools panel, which `@spiriit/vite-devtools-svg-spritemap`
   * brings. When that package is missing, Vite DevTools offers to install it. Set to false to
   * leave this spritemap out: with every instance out, there is no panel and no offer.
   * @default true
   */
  devtools?: boolean
}

export interface TypesConfig {
  /**
   * File destination of the generated type definitions, e.g. `src/types/spritemap.d.ts`.
   */
  filename: string
  /**
   * Map of `TypeName` → glob(s). Each glob is matched against icon file paths
   * and the matching icon ids become a union type named after the key. A glob
   * starting with `!` leaves out the icons it matches.
   */
  groups?: Record<string, Glob>
}

export type TypesOptions = TypesConfig | string | false

/**
 * Resolved `types` option (normalized from {@link TypesOptions}). `groups`
 * always defaults to `{}` when omitted by the user.
 */
export interface OptionsTypes {
  filename: string
  groups: Record<string, Glob>
}

export interface OptionsOutput {
  /**
   * The destination of the file. You can use output filename like Rollup. Note: Doesn't support hash number.
   * @see https://www.rollupjs.org/guide/en/#outputassetfilenames
   * @default '[name].[hash][extname]'
   */
  filename: string
  /**
   * The name of file, appear on the manifest key. Its base name (extension
   * stripped) also fills the `[name]` token in {@link OptionsOutput.filename}.
   * @default spritemap.svg
   */
  name: string
  /**
   * Insert use element in the spritemap
   * @default true
   */
  use: boolean
  /**
   * Insert view element in the spritemap
   * @default true
   */
  view: boolean
  /**
   * Which attribute(s) to reference the sprite with on generated `<use>`
   * elements:
   * - `'xlink:href'`: the deprecated attribute (legacy browser support)
   * - `'href'`: the standard SVG 2 attribute
   * - `'both'`: emit `href` with an `xlink:href` fallback for older browsers
   * @default 'xlink:href'
   */
  hrefAttribute: 'xlink:href' | 'href' | 'both'
}

export interface OptionsStyles {
  /**
   * Filename of the style file
   * @example 'src/scss/spritemap.scss'
   */
  filename: string
  /**
   * The CSS processor language
   */
  lang: StylesLang
  /**
   * What the stylesheet holds: `'data'` for the declarations block (the prefix, the
   * sprites map and, when an icon declares one, the variable defaults map), `'mixin'`
   * for the mixin reading it, `'bg'`/`'mask'`/`'bg-frag'` for the css classes. Each
   * language ignores the entries that do not apply to it.
   * @default true
   */
  include: boolean | StylesInclude[]
  /**
   * Names of variables/mixin inside the stylesheet
   */
  names: OptionsStylesNames
  /**
   * Size output configuration for width/height values
   */
  sizes: OptionsStylesSizes
  callback?: StylesCallback
}

/** Called once per sprite, in spritemap order. `isLast` is `true` on the final one. */
export type SpritemapGenerator = (svg: SvgDataUriMapObject, isLast: boolean) => string

export interface StylesCallbackContext {
  /**
   * Content of the generated styles
   */
  content: string
  /**
   * Plugin options
   */
  options: Options
  /**
   * Spritemap helper looping inside svg data through a callback
   */
  createSpritemap: (generator: SpritemapGenerator) => string
}

/** Named so a `styles.callback` extracted to a function can be typed. */
export type StylesCallback = (ctx: StylesCallbackContext) => string

export interface OptionsRoute {
  /**
   * Route name of the spritemap
   * @description Used in logging and styles generation
   * @default 'spritemap'
   */
  name: string
  /**
   * Route url use to serve the spritemap
   * @default '/__spritemap'
   */
  url: string
}

export interface OptionsStylesNames {
  /**
   * @default 'sprites-prefix'
   */
  prefix: string
  /**
   * @default 'sprites'
   */
  sprites: string
  /**
   * @default 'sprite'
   */
  mixin: string
  /**
   * Name of the map holding each sprite's variable defaults
   * @default 'sprites-variables'
   */
  variables: string
}

export interface OptionsStylesSizes {
  /**
   * The CSS unit for width/height values
   * @default 'px'
   */
  unit: string
  /**
   * Base value to divide dimensions by (useful for px to em/rem conversion)
   * @default 1
   */
  base: number
}

export interface Options {
  oxvg?: boolean | OXVGConfig
  svgo?: boolean | SvgoConfig
  styles: OptionsStyles | false
  types: OptionsTypes | false
  output: OptionsOutput | false
  prefix: string
  injectSvgOnDev: boolean
  idify: (name: string, svg: Omit<SvgMapObject, 'id'>) => string
  route: OptionsRoute
  gutter: number
  variables: OptionsVariables | false
  devtools: boolean
}

export interface SvgMapObject {
  /**
   * The interpreted width attribute of the svg
   */
  width: number
  /**
   * The interpreted height attribute of the svg
   */
  height: number
  /**
   * The interpreted viewbox attribute of the svg
   */
  viewBox: number[]
  /**
   * The filepath of the svg
   */
  filePath: string
  /**
   * ID returned by idify function
   */
  id: string
  /**
   * The source code of the svg. Keeps `var(--name, default)` verbatim unless
   * the `variables.spritemap` option is set to `'resolve'`.
   */
  source: string
  /**
   * Themable values of the svg. Only set when it declares at least one
   * `var(--name)` in an attribute.
   */
  variables?: SvgVariables
}

export interface UserOptionsLogs {
  warn: string[]
}
