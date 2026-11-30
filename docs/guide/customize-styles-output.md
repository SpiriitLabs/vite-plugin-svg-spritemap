# Customize styles output

By default, the plugin generates CSS classes, or for SCSS, Less and Stylus a mixin with the variables holding all sprites data.

There are three ways to change that, from the lightest to the heaviest: rename what the stylesheet declares, choose which parts it holds, or write its content yourself.

## Renaming the mixin and the variables

The [`styles.names`](/options/styles#styles-names) option renames the mixin, the sprites map, the prefix variable and the [variable](/guide/variables) defaults map.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg', {
      styles: {
        filename: 'src/scss/spritemap.scss',
        names: {
          mixin: 'icon-sprite',
          prefix: 'icon-prefix',
          sprites: 'icons'
        }
      }
    })
  ]
}
```

## Choosing what to include

The [`styles.include`](/options/styles#styles-include) option controls exactly what the stylesheet holds. For example, `['data']` keeps the declarations block of SCSS/Less/Stylus and leaves the mixin out, and `['bg']` keeps only the background classes in CSS.

## Writing your own output

The [`styles.callback`](/options/styles#styles-callback) option hands you the content the plugin generated and lets you return what is written instead. It receives:

- `content`, the default output, to extend rather than replace
- `options`, the resolved options of the plugin
- `createSpritemap`, a helper to write your own output icon by icon

In the example below, each CSS class also gets the size of its icon, which the default classes do not set:

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg', {
      styles: {
        filename: 'src/css/spritemap.css',
        callback: ({ content, options, createSpritemap }) => {
          const sizes = createSpritemap((svg) => {
            const selector = `.${options.prefix}${svg.id}`
            return `${selector} { width: ${svg.width}px; height: ${svg.height}px; }`
          })
          return content + sizes
        }
      }
    })
  ]
}
```

::: warning The callback does not replace the mixin
What you return takes the place of the CSS classes, or of the declarations block in SCSS/Less/Stylus. There, the mixin is still written after it whenever [`include`](/options/styles#styles-include) covers `'mixin'`, and it looks every icon up in the sprites map. Keep `content` in what you return, or leave the mixin out with `include`.
:::

### What an icon exposes

The `createSpritemap` helper iterates over every icon and calls your generator with `(svg, isLast)`: `svg` exposes `id`, `width`, `height`, `viewbox` and `svgDataUri`, while `isLast` is `true` on the final icon (handy for separators).

An icon that declares [variables](/guide/variables) also exposes `variableDefaults`, a map of variable name to its default, and `svgDataUriTemplate`, the same data URI with each themable value replaced by a `___name___` token. They are not available under the same conditions:

- `variableDefaults` is there for every icon that declares a variable, whatever the `lang` and the `include`.
- `svgDataUriTemplate` is only written when the plugin also emits the mixin that reads it, so it needs a `lang` other than `css` and an [`include`](/options/styles#styles-include) covering both `'data'` and `'mixin'`. It roughly doubles a themable icon's entry, so it is left out rather than paid for unused.

Both are `undefined` for an icon that declares nothing, and with `variables: false`.

### Typing the callback

Written inline as above, the callback infers its own types. Extracted to a named function it no longer can, so `StylesCallback` types the whole thing:

```ts
import type { StylesCallback } from '@spiriit/vite-plugin-svg-spritemap'

const callback: StylesCallback = ({ createSpritemap }) =>
  createSpritemap(svg => `.icon-${svg.id} { background: url("${svg.svgDataUri}"); }`)
```

`StylesCallbackContext` names the object it receives and `SpritemapGenerator` the function `createSpritemap` takes, for the times you need either one apart.
