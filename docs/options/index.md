# Options

The first argument is a glob, or an array of globs, that matches your SVG files. Globs are resolved from the Vite root, with [tinyglobby](https://github.com/SuperchupuDev/tinyglobby).

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ]
}
```

In an array, a glob starting with `!` leaves out the files it matches, at startup and when the dev server sees a file being added or changed. To leave out a whole folder, end the glob with `/**`: `!./src/icons/legacy/**`.

```ts
VitePluginSvgSpritemap(['./src/icons/*.svg', '!./src/icons/legacy-*.svg'])
```

The second argument is an object of options. All of them are optional. The example below shows every option, and each one is described further down.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/**/*.svg', {
      prefix: 'icon-',
      route: {
        url: '/__spritemap',
        name: 'spritemap',
      },
      output: {
        filename: '[name].[hash][extname]',
        name: 'spritemap.svg',
        use: true,
        view: false,
        hrefAttribute: 'xlink:href',
      },
      styles: {
        filename: 'src/scss/spritemap.scss',
        lang: 'scss',
        include: ['data', 'mixin'],
        names: {
          prefix: 'sprites-prefix',
          sprites: 'sprites',
          mixin: 'sprite',
          variables: 'sprites-variables',
        },
        sizes: {
          unit: 'px',
          base: 1,
        },
        callback: ({ content, options, createSpritemap }) => {
          return content
        },
      },
      types: {
        filename: 'src/types/spritemap.d.ts',
        groups: {
          Social: 'src/icons/social/*.svg',
        },
      },
      variables: {
        spritemap: 'preserve',
      },
      svgo: {
        plugins: [
          {
            name: 'removeStyleElement',
          },
        ],
      },
      oxvg: true,
      idify: (name, svg) => `icon-${name}-cheese`,
      injectSvgOnDev: true,
      gutter: 0,
      devtools: true,
    })
  ]
}
```

The example shows the shape each option accepts, not its default value. Most options also have a shorter form:

| Option | Shorter form |
| --- | --- |
| `output`, `styles`, `types` | a string, or `false` |
| `route` | a string |
| `variables`, `svgo`, `oxvg` | a boolean |

[svgo](#svgo) and [oxvg](#oxvg) are alternatives: the plugin only runs one of them. SVGO is used whenever it is installed and not set to `false`.

::: tip The option types are exported
`UserOptions` types the whole options object. Use it when you build a config outside `vite.config.ts`, so it still gets checked:

```ts
import type { UserOptions, VariablesSpritemapMode } from '@spiriit/vite-plugin-svg-spritemap'

const spritemap: VariablesSpritemapMode = 'resolve'
export const icons: UserOptions = {
  prefix: 'icon-',
  variables: { spritemap }
}
```

The types of what the plugin passes to your functions are exported too. You need them when you move a [`styles.callback`](/guide/customize-styles-output) or an `idify` out of the config, into a named function:

- `StylesCallback`, and its parts `StylesCallbackContext` and `SpritemapGenerator`
- `Options`, `SvgMapObject`, `SvgDataUriMapObject` and `SvgVariables`
- the option types themselves: `OptionsStyles`, `OptionsVariables`, `StylesLang`, `StylesInclude`, …

A callback written inline needs none of them: its types are inferred.
:::

## output

See [Output options](/options/output).

## styles

See [Styles options](/options/styles).

## types

- **Type:** `false | string | { filename: string, groups?: Record<string, string | string[]> }`
- **Default:** `false`

Generates a TypeScript file with the names of your icons. You can then type the props of your components with it, and TypeScript catches an icon name that doesn't exist.

- A string such as `src/types/spritemap.d.ts` is where the file is written, relative to the Vite root.
- `false` generates nothing.
- An object also lets you generate [grouped types](#grouped-types).

The file holds up to three types:

| Type | What it is | Generated |
| --- | --- | --- |
| `Icons` | a union of every icon id, without the prefix | always |
| `Prefix` | the [`prefix`](#prefix) of the spritemap, as a string literal | when a prefix is set |
| `IconsPrefixed` | every icon id with the prefix in front (`'sprite-icon1'`, `'sprite-icon2'`, …), built as a template literal type | when a prefix is set |

With `prefix: false`, only `Icons` is generated.

::: details Example

```ts
// vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg', {
      types: 'src/types/spritemap.d.ts',
    }),
  ],
}
```

This generates `src/types/spritemap.d.ts`:

```ts
// Generated by vite-plugin-svg-spritemap
export type Prefix = 'sprite-'

export type Icons = 'icon1' | 'icon2' | 'icon3'
export type IconsPrefixed = `${Prefix}${Icons}`
```

:::

### Grouped types

Pass an object to split your icons into named types, next to the global `Icons` type. It is useful when your icons are in separate folders, such as `icons` and `flags`, and you want one type per folder.

- **`filename`**: where the file is written, like the string form above.
- **`groups`** (optional): an object whose keys are type names and whose values are globs. Each glob is matched against the **file paths** of the icons. The ids of the matching icons become a union type named after the key.

Three things to know about groups:

- A group that matches no icon is typed `never`.
- Like the first argument, a group can be an array whose globs starting with `!` leave icons out: `['src/icons/ui/*.svg', '!src/icons/ui/legacy-*.svg']`.
- A group named `Icons`, `Prefix` or `IconsPrefixed` is skipped, with a warning.

::: details Example

```ts
// vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/**/*.svg', {
      types: {
        filename: 'src/types/spritemap.d.ts',
        groups: {
          Social: 'src/icons/social/*.svg',
          Ui: 'src/icons/ui/*.svg',
        },
      },
    }),
  ],
}
```

Given `src/icons/social/{twitter,facebook}.svg` and `src/icons/ui/arrow.svg`, this generates:

```ts
// Generated by vite-plugin-svg-spritemap
export type Prefix = 'sprite-'

export type Icons = 'arrow' | 'facebook' | 'twitter'
export type IconsPrefixed = `${Prefix}${Icons}`

export type Social = 'facebook' | 'twitter'
export type SocialPrefixed = `${Prefix}${Social}`

export type Ui = 'arrow'
export type UiPrefixed = `${Prefix}${Ui}`
```

:::

## variables

- **Type:** `boolean | { spritemap?: 'preserve' | 'resolve' }`
- **Default:** `{ spritemap: 'preserve' }`

Controls icon variables. A `var(--name, default)` written in an SVG becomes a themable value, and your SCSS, Stylus or Less mixin can override it each time you use the icon. The `var()` can sit in a presentation attribute, a `style` attribute or a `<style>` element. See the [Variables guide](/guide/variables).

Set it to `false` to skip the parsing entirely. No defaults map is generated then.

## variables.spritemap

- **Type:** `'preserve' | 'resolve'`
- **Default:** `'preserve'`

How themable values are written in the generated spritemap, that is, the `<symbol>`/`<view>` content served at the route and emitted on build.

- `'preserve'` keeps `fill="var(--color, #fff)"` as you wrote it. Any `<use>` element can then be themed at runtime with CSS custom properties, even through an external reference.
- `'resolve'` replaces each `var()` with its default (`fill="#fff"`). Choose it when a tool that reads the spritemap doesn't handle `var()`.

This option doesn't change the generated stylesheet. There, a data URI always has the defaults written in, and the mixin substitutes your values at compile time in both modes.

## prefix

- **Type:** `string | false`
- **Default:** `'sprite-'`

The prefix of each sprite id in `<symbol>`, `<use>` and `<view>`. With the default, `alert.svg` is referenced as `#sprite-alert`. Set it to `false` to remove the prefix.

We recommend keeping one. It prevents conflicts with the other SVGs and ids of your project.

## svgo

- **Type:** `boolean | object`
- **Default:** `false` if SVGO not installed, `true` if SVGO is installed

Optimizes each icon with [SVGO](https://svgo.dev).

- `true` uses the [default SVGO preset](https://github.com/svg/svgo#default-preset).
- `false` turns the SVGO optimization off.
- An object is passed to SVGO as its options.

::: tip Leave `prefixIds` off
The plugin already scopes the ids inside each icon to its symbol (see [Styles inside an icon](/guide/styles-inside-an-icon)). SVGO's `prefixIds` plugin would rewrite every `#` reference on top of that. An icon that reuses another sprite, with `<use href="#sprite-arrow"/>`, would then point at an id that doesn't exist.
:::

::: warning Install SVGO yourself
SVGO is an optional peer dependency. To have your SVG files processed with it, install `svgo` (version 4) in your project.
:::

::: code-group

```bash [npm]
npm i -D svgo
```

```bash [Yarn]
yarn add -D svgo
```

```bash [pnpm]
pnpm add -D svgo
```

```bash [Bun]
bun add -D svgo
```
:::

## oxvg

- **Type:** `boolean | object`
- **Default:** `false` if OXVG not installed, `true` if OXVG is installed

Optimizes each icon with [OXVG](https://github.com/noahbald/oxvg), an SVG optimizer written in Rust.

- `true` runs the same configuration as the [svgo](#svgo) option, translated to OXVG jobs. Both optimizers then enable the same jobs and disable the same ones.
- `false` turns the OXVG optimization off.
- An object is passed to OXVG as its options.

::: tip SVGO comes first
OXVG is only used when SVGO isn't installed, or when [svgo](#svgo) is set to `false`.
:::

::: tip Leave `prefixIds` off
The plugin already scopes the ids inside each icon to its symbol (see [Styles inside an icon](/guide/styles-inside-an-icon)). OXVG's `prefixIds` job would rewrite every `#` reference on top of that. An icon that reuses another sprite, with `<use href="#sprite-arrow"/>`, would then point at an id that doesn't exist.
:::

::: warning Install `@oxvg/napi` 0.0.8 to 0.0.10
Other versions don't work:

- 0.0.7 aborts the process on a `var()` in a style declaration.
- Earlier versions either ship no `convertSvgoConfig` at all, or translate the SVGO config differently.

You don't have to add the native binding for your platform. `@oxvg/napi` lists all of them as optional dependencies, and your package manager keeps the one that matches.
:::

::: code-group

```bash [npm]
npm i -D @oxvg/napi
```

```bash [Yarn]
yarn add -D @oxvg/napi
```

```bash [pnpm]
pnpm add -D @oxvg/napi
```

```bash [Bun]
bun add -D @oxvg/napi
```
:::

## injectSvgOnDev

- **Type:** `boolean`
- **Default:** `false`

Injects the spritemap into the `<body>` of the page in dev. It is useful to work around CORS issues with a [backend](/guide/backend-integration).

The spritemap goes in a hidden `<div>` with the id `vite-plugin-svg-spritemap`. With [multiple instances](/guide/multiple-instances#injectsvgondev), each instance that sets the option injects its own `<div>`: the first one keeps that id, and the others add their [`route.name`](#route) to it.

::: warning The `<style>` element of an icon becomes a stylesheet of your page
With this option, the spritemap is part of your page. A `<style>` element in one of your icons then styles the whole page: it restyles anything its selectors match, such as the `.cls-1` or `.st0` an editor exports.

This only shows up in dev. In a build, the spritemap is referenced through a URL, and the same rules stay inside the spritemap document. See [Styles inside an icon](/guide/styles-inside-an-icon).
:::

## idify

- **Type:** `(name: string, svg: Omit<SvgMapObject, 'id'>) => string`
- **Default:** `name => name`

A function to customize the id of each symbol in the spritemap. It receives:

- `name`, the file name of the icon without its extension
- `svg`, an object describing the icon: `filePath`, `width`, `height`, `viewBox` and `source`

The [`prefix`](#prefix) is added in front of what it returns.

In the example below, each icon is named after its folder:

```ts
import { basename, dirname } from 'node:path'

VitePluginSvgSpritemap('./src/icons/**/*.svg', {
  // src/icons/social/x.svg => sprite-social-x
  idify: (name, svg) => `${basename(dirname(svg.filePath))}-${name}`,
})
```

When two icons end up with the same id, the plugin warns and names every file that claims it. Only one of them is kept in the spritemap, the stylesheet and the types: the first by path, so `icons/a/arrow.svg` wins over `icons/b/arrow.svg` on every run. In dev, when that file is deleted, the next one by path takes its place.

### Special characters in an id

Keep ids to letters, digits, `-` and `_`.

Any other character is escaped in the generated stylesheet and types: the space in `my icon.svg`, the dot in `a.b.svg`, a quote. The files stay valid, but the class becomes `.sprite-my\ icon`, and the plugin warns about each icon concerned.

Two languages go further and leave the icon out of the stylesheet:

- **Less** leaves out any id that holds something other than ASCII letters, digits, `-` and `_`, because Less can't look such an id up.
- **Stylus** leaves out an id that holds both kinds of quote.

Use `idify` to turn such names into plain ids:

```ts
VitePluginSvgSpritemap('./src/icons/*.svg', {
  // my icon.svg => sprite-my-icon
  idify: name => name.replace(/[^\w-]+/g, '-'),
})
```

## route

- **Type:** `string | { url: string, name?: string }`
- **Default:** `'/__spritemap'`

The URL the spritemap is served at in dev. It is also the URL you write in your source to reference the spritemap.

It should start with a slash. If it doesn't, the plugin adds one and warns.

Change it to run [multiple instances](/guide/multiple-instances) of the plugin: each instance needs its own route.

You can also pass an object with `url` and `name`, to choose the name of the instance. The plugin uses this name in its logs and in its module id.

```ts
// Example route object
const route = {
  url: '/__flags',
  name: 'flags',
}
```

`name` defaults to the URL without its leading slash. So it is `spritemap` when you leave the option alone.

The name is also how you import the instance: `virtual:spritemap/<name>`. `virtual:spritemap`, with nothing after it, is the instance named `spritemap`. See [virtual:spritemap](/guide/virtual-spritemap#choosing-an-instance).

On build, every reference to this route is rewritten to the URL of the emitted file, following Vite's `base`. See [Deployment](/guide/deployment).

## gutter

- **Type:** `number`
- **Default:** `0`

The space, in pixels, between two sprites in the spritemap. It helps prevent an icon from bleeding into its neighbor when it is displayed through a [fragment](/options/output#output-view).

## devtools

- **Type:** `boolean`
- **Default:** `true`

Lists this spritemap in the [Vite DevTools panel](/guide/devtools), when your project has the `@spiriit/vite-devtools-svg-spritemap` package. When it doesn't, Vite DevTools offers to install it.

Set it to `false` to leave the spritemap out. When every instance is out, there is no panel and no offer to install it.
