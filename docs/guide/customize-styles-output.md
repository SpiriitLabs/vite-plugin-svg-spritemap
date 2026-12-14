# Customize styles output

By default, a CSS stylesheet holds classes. An SCSS, Less or Stylus stylesheet holds a mixin, and variables with the data of every sprite.

You can change that in three ways, from the lightest to the heaviest: rename what the stylesheet declares, choose which parts it holds, or write its content yourself.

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

The [`styles.include`](/options/styles#styles-include) option controls exactly what the stylesheet holds. For example:

- `['data']` keeps the declarations of SCSS, Less or Stylus, and leaves the mixin out.
- `['bg']` keeps only the background classes in CSS.

## Writing your own output

The [`styles.callback`](/options/styles#styles-callback) option gives you the content the plugin generated. What you return is written instead. The callback receives:

- `content`, the default output. Keep it in what you return to extend the output, not replace it.
- `options`, the resolved options of the plugin
- `createSpritemap`, a helper to write your own output, icon by icon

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

::: warning The callback doesn't replace the mixin
What you return replaces the CSS classes. In SCSS, Less and Stylus, it replaces the declarations block.

In these three languages, the mixin is still written after it whenever [`include`](/options/styles#styles-include) holds `'mixin'`. And the mixin looks every icon up in the sprites map.

So either keep `content` in what you return, or leave the mixin out with `include`.
:::

### What an icon exposes

The `createSpritemap` helper goes through every icon and calls your function with two arguments, `(svg, isLast)`:

- `svg` describes the icon, with the properties below.
- `isLast` is `true` for the last icon, which is handy for separators.

| Property of `svg` | What it holds | Available |
| --- | --- | --- |
| `id` | the id of the icon, without the prefix | always |
| `width`, `height` | the size of the icon | always |
| `viewbox` | the viewBox of the icon | always |
| `svgDataUri` | the icon as a data URI | always |
| `variableDefaults` | the name of each [variable](/guide/variables) with its default | when the icon declares a variable |
| `svgDataUriTemplate` | the same data URI, with each themable value replaced by a `___name___` token | when the icon declares a variable **and** the plugin writes the mixin |

The last two are not available under the same conditions:

- `variableDefaults` is there for every icon that declares a variable, whatever the `lang` and the `include`.
- `svgDataUriTemplate` is only written when the plugin also writes the mixin that reads it. That takes a `lang` other than `css`, and an [`include`](/options/styles#styles-include) that holds both `'data'` and `'mixin'`. It roughly doubles the entry of a themable icon, so the plugin leaves it out when nothing would read it.

Both are `undefined` for an icon that declares no variable, and with `variables: false`.

### Typing the callback

Written inline, as above, the callback gets its types by inference. Once you move it into a named function, it no longer does. Type it with `StylesCallback`:

```ts
import type { StylesCallback } from '@spiriit/vite-plugin-svg-spritemap'

const callback: StylesCallback = ({ createSpritemap }) =>
  createSpritemap(svg => `.icon-${svg.id} { background: url("${svg.svgDataUri}"); }`)
```

Two more types are exported, for when you need one part on its own: `StylesCallbackContext` is the object the callback receives, and `SpritemapGenerator` is the function you pass to `createSpritemap`.
