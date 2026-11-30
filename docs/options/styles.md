# Styles options

See the [Styles guide](/guide/styles) for how to use the generated stylesheet.

## styles

- **Type:** `false | string | object`
- **Default:** `false`

Enables the generation of a stylesheet. As a string, it is a shorthand for [`styles.filename`](/options/styles#styles-filename), like `src/css/spritemap.css`. As an object, it takes the options below, `filename` being the only required one.

## styles.filename

- **Type:** `string`
- **Default:** `undefined`

Where the stylesheet is written, relative to the Vite root: usually inside your source folder, next to the styles that load it.

## styles.lang

- **Type:** `'less' | 'scss' | 'styl' | 'css' | undefined`
- **Default:** `undefined`

Enforce the language of the generated styles. By default, it is detected from the extension of the filename, and falls back to `css` when the extension is not one of the four.

## styles.include

- **Type:** `boolean | Array<'data' | 'mixin' | 'bg' | 'mask' | 'bg-frag'>`
- **Default:** `true`

This allows you to choose what to include in the styles output.

`true` is everything the language can emit, so `['data', 'mixin']` for SCSS/Less/Stylus and `['bg', 'mask', 'bg-frag']` for CSS. `false` is nothing at all, leaving only what a [`callback`](/guide/customize-styles-output) returns.

An array is a free subset of the five entries rather than one of those two sets: each language reads the ones that apply to it and ignores the rest, so `['mask']` gives you the mask classes alone in CSS. The entries are exported as `StylesInclude`, and `StylesIncludeInput` adds the deprecated alias below.

`'data'` is the declarations block the mixin reads: the prefix, the sprites map (each icon's data URI, width and height) and, when an icon declares a [variable](/guide/variables), the defaults map. CSS has no such block, so the entry emits nothing there.

`'mixin'` cannot stand on its own: it looks every sprite up in the declarations `'data'` writes, so `['mixin']` is read as `['mixin', 'data']` and warns. The reverse is fine, `['data']` gives you the declarations with no mixin.

`'bg'`, `'mask'` and `'bg-frag'` are the three [CSS classes](/guide/styles#using-plain-css-classes) written per icon.

::: warning Deprecated
`'data'` was named `'variables'` until 7.2.0, when an icon gained variables of its own. The old entry is still accepted, renamed with a warning, and will be dropped in the next major. Icon variables are the [`variables`](/options/#variables) option, not an `include` entry: `variables: false` drops the defaults map and the compile-time substitution while keeping the sprites map and a working mixin.
:::

## styles.names

- **Type:** `{ prefix?: string, sprites?: string, mixin?: string, variables?: string }`
- **Default:** `{ prefix: 'sprites-prefix', sprites: 'sprites', mixin: 'sprite', variables: 'sprites-variables' }`

Allows you to customize the names of the variables and of the mixin in the generated SCSS/Less/Stylus. Each name is optional and has to be unique.

| Name | What it names |
| --- | --- |
| `prefix` | the variable holding the [`prefix`](/options/#prefix) option |
| `sprites` | the map holding each sprite's data URI and sizes |
| `mixin` | the mixin |
| `variables` | the map holding each sprite's [variable](/guide/variables) defaults |

## styles.sizes

- **Type:** `{ unit?: string, base?: number }`
- **Default:** `{ unit: 'px', base: 1 }`

Allows you to customize the CSS unit and base value used for width/height output in the generated stylesheets. This is useful for outputting relative units like `em` or `rem` instead of pixels.

### Example: Using `em` units

```js
VitePluginSvgSpritemap('./src/icons/*.svg', {
  styles: {
    filename: 'src/styles/spritemap.scss',
    sizes: {
      unit: 'em',
      base: 16
    }
  }
})
```

With this configuration, a sprite with dimensions `32x32` pixels will output as `2em x 2em` (32 / 16 = 2).

This enables responsive icon sizing using font-size:

```scss
.icon {
  @include sprite('alert', $include-size: 'box'); // width: 2em; height: 2em
}

.container {
  font-size: 200%; /* Icon will be twice the size */
}
```

## styles.callback

- **Type:** `StylesCallback | undefined`
- **Default:** `undefined`

A function receiving the generated content and returning what is written instead, to customize the output of the styles file (see [Customize styles output](/guide/customize-styles-output)).
