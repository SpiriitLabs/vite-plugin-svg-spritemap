# Styles options

See the [Styles guide](/guide/styles) for how to use the generated stylesheet.

## styles

- **Type:** `false | string | object`
- **Default:** `false`

Generates a stylesheet.

- A string such as `src/css/spritemap.css` is a shorthand for [`styles.filename`](/options/styles#styles-filename).
- An object takes the options below. Only `filename` is required.

## styles.filename

- **Type:** `string`
- **Default:** `undefined`

Where the stylesheet is written, relative to the Vite root. It usually goes inside your source folder, next to the styles that load it.

## styles.lang

- **Type:** `'less' | 'scss' | 'styl' | 'css' | undefined`
- **Default:** `undefined`

Forces the language of the generated stylesheet. By default, the language is detected from the extension of the filename. It falls back to `css` when the extension is not one of the four.

## styles.include

- **Type:** `boolean | Array<'data' | 'mixin' | 'bg' | 'mask' | 'bg-frag'>`
- **Default:** `true`

Chooses what the stylesheet holds. There are five entries:

| Entry | What it writes | Language |
| --- | --- | --- |
| `'data'` | the declarations the mixin reads: the prefix, the sprites map (data URI, width and height of each icon) and, when an icon declares a [variable](/guide/variables), the defaults map | SCSS, Less, Stylus |
| `'mixin'` | the mixin | SCSS, Less, Stylus |
| `'bg'` | a `background` [class](/guide/styles#using-plain-css-classes) per icon | CSS |
| `'mask'` | a `mask` class per icon | CSS |
| `'bg-frag'` | a `background` class per icon, pointing at a fragment of the spritemap | CSS |

The option takes a boolean or an array:

- `true` is everything the language can write: `['data', 'mixin']` for SCSS, Less and Stylus, `['bg', 'mask', 'bg-frag']` for CSS.
- `false` is nothing at all. The file then only holds what a [`callback`](/guide/customize-styles-output) returns.
- An array can hold any of the five entries. Each language reads the entries that apply to it and ignores the others. In CSS, `['mask']` gives you the mask classes alone.

**`'mixin'` needs `'data'`.** The mixin looks every sprite up in the declarations that `'data'` writes. So `['mixin']` is read as `['mixin', 'data']`, with a warning. The other way round is fine: `['data']` gives you the declarations without the mixin.

The entries are exported as the `StylesInclude` type. `StylesIncludeInput` also accepts the deprecated alias below.

::: warning `'variables'` is deprecated, use `'data'`
`'data'` was named `'variables'` until 7.2.0, the version where icons got variables of their own. The old name is still accepted and renamed for you, with a warning. It will be removed in the next major version.

Icon variables are not an `include` entry. They are the [`variables`](/options/#variables) option. `variables: false` removes the defaults map and the compile-time substitution, and keeps the sprites map and a working mixin.
:::

## styles.names

- **Type:** `{ prefix?: string, sprites?: string, mixin?: string, variables?: string }`
- **Default:** `{ prefix: 'sprites-prefix', sprites: 'sprites', mixin: 'sprite', variables: 'sprites-variables' }`

Renames the variables and the mixin of the generated SCSS, Less or Stylus. Each name is optional, and the four must be different from one another.

| Name | What it names |
| --- | --- |
| `prefix` | the variable holding the [`prefix`](/options/#prefix) option |
| `sprites` | the map holding each sprite's data URI and sizes |
| `mixin` | the mixin |
| `variables` | the map holding each sprite's [variable](/guide/variables) defaults |

## styles.sizes

- **Type:** `{ unit?: string, base?: number }`
- **Default:** `{ unit: 'px', base: 1 }`

Sets the CSS unit of the widths and heights in the generated stylesheet, and the value they are divided by. Use it to get a relative unit such as `em` or `rem` instead of pixels.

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

With this configuration, a sprite of `32x32` pixels is written as `2em x 2em` (32 / 16 = 2).

The icon then follows the font size:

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

A function to customize the content of the stylesheet. It receives the content the plugin generated and returns what is written instead. See [Customize styles output](/guide/customize-styles-output).
