# Multiple instances

To generate several spritemaps, icons and flags for example, add the plugin several times. Each instance needs its own [`route`](/options/#route): the first one below keeps the default `/__spritemap`, and the second is served at `/__flags`.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg'), // route: '/__spritemap' by default
    VitePluginSvgSpritemap('./src/flags/*.svg', {
      route: '/__flags'
    })
  ]
}
```

Reference each spritemap by its own route:

```html
<svg><use xlink:href="/__spritemap#sprite-spiriit"></use></svg>
<svg><use xlink:href="/__flags#sprite-fr"></use></svg>
```

Each instance also gets its own module: `virtual:spritemap` for the first one above and `virtual:spritemap/__flags` for the second, named after [`route.name`](/options/#route). See [virtual:spritemap](/guide/virtual-spritemap#choosing-an-instance).

## Styles

Give each instance its own stylesheet. In Less and Stylus, and in Sass loaded without a namespace, every stylesheet declares its mixin and its variables in the same scope, so two instances also need different [`styles.names`](/options/styles#styles-names) to be loaded side by side:

```ts
VitePluginSvgSpritemap('./src/flags/*.svg', {
  route: '/__flags',
  styles: {
    filename: 'src/scss/spritemap-flags.scss',
    names: {
      prefix: 'flags-prefix',
      sprites: 'flags',
      mixin: 'flag',
      variables: 'flags-variables'
    }
  }
})
```

If you only read sizes or data URIs from one of the instances, set its [`styles.include`](/options/styles#styles-include) to `['data']` to leave its mixin out of the output.
