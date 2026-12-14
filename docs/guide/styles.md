# Styles

The plugin can generate a stylesheet to use your icons from CSS, as backgrounds or masks. In SCSS, Stylus and Less it holds a mixin and a map of every sprite (data URI and sizes). In plain CSS it holds ready-made classes.

## Generating the stylesheet

Set the [`styles`](/options/styles) option to where the file should be written. The language is detected from the extension: `.scss`, `.styl`, `.less` or `.css`.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg', {
      styles: 'src/scss/spritemap.scss'
    })
  ]
}
```

The plugin writes that file and rewrites it whenever an icon changes, so don't edit it by hand. Load it from your own styles, and make sure your styles are [loaded through Vite](https://vite.dev/guide/features#css).

## Using SCSS/Less/Stylus mixins

The `sprite` mixin puts one icon on the element, as a `background` by default:

::: code-group
```scss [SCSS]
@use './spritemap' as *;

.icon-alert {
  @include sprite('alert');
}
```

```styl [Stylus]
@import './spritemap.styl'

.icon-alert
  sprite('alert')
```

```less [Less]
@import './spritemap.less';

.icon-alert {
  .sprite('alert');
}
```
:::

::: tip Sass namespaces
`@use './spritemap' as *` loads the mixin and the map without a namespace. With a namespace, as in `@use './spritemap' as sprite`, they become `sprite.sprite()` and `sprite.$sprites`. The [variables guide](/guide/variables) is written that way. The old `@import` still works, but Sass has deprecated it.
:::

### Mixin arguments

The mixin takes the name of the sprite and five optional arguments. The three languages accept the same ones, and you can write each value with or without quotes.

| Argument | Values | Default | Effect |
| --- | --- | --- | --- |
| `$name` | a sprite id | required | which icon to emit |
| `$include-size` | `false`, `true`, `'box'` | `false` | `true` adds `<mode>-size`, `'box'` sets `width` and `height` instead |
| `$type` | `'uri'`, `'fragment'` | `'uri'` | an inlined data URI, or a fragment reference to the spritemap |
| `$mode` | a property name | `'background'` | the property the icon is set on, `'mask'` for example |
| `$route` | a url | the [`route`](/options/#route) option | the spritemap a `'fragment'` points at |
| `$variables` | a map, a list of pairs in Less | empty | the [variable](/guide/variables) values for this call |

::: code-group
```scss [SCSS]
@include sprite('alert', $include-size: 'box', $mode: 'mask');
```

```styl [Stylus]
sprite('alert', $include-size: 'box', $mode: 'mask')
```

```less [Less]
.sprite('alert'; @include-size: 'box'; @mode: 'mask');
```
:::

To change the colors or the stroke widths of an icon each time you use it, see the [variables](/guide/variables) guide.

### The sprites map

Next to the mixin, the stylesheet declares a `sprites` map. For each icon, it holds the data URI (`uri`), the `width` and the `height`. Loop over it to write every icon at once, or read a size from it:

::: code-group
```scss [SCSS]
@use 'sass:map';
@use './spritemap' as *;

@each $name, $sprite in $sprites {
  .icon-#{$name} {
    @include sprite($name);
    width: map.get($sprite, width);
    height: map.get($sprite, height);
  }
}
```

```styl [Stylus]
@import './spritemap.styl'

for $name, $sprite in $sprites
  .icon-{$name}
    sprite($name)
    width: $sprite[width]
    height: $sprite[height]
```

```less [Less]
@import './spritemap.less';

each(@sprites, {
  @name: replace(@key, '^@', '');
  .icon-@{name} {
    .sprite(@name);
    width: @value[width];
    height: @value[height];
  }
});
```
:::

Sizes are written in pixels by default. See [`styles.sizes`](/options/styles#styles-sizes) to get `em` or `rem` instead.

You can also change the names of the mixin and of the map, and what the stylesheet holds. See [Customize styles output](/guide/customize-styles-output).

## Using plain CSS classes

With a `.css` filename, there is no mixin. The plugin writes three classes per icon instead, named after the [`prefix`](/options/#prefix) and the icon:

| Class | Declaration | [`include`](/options/styles#styles-include) entry |
| --- | --- | --- |
| `.sprite-alert` | `background`, the icon as a data URI | `'bg'` |
| `.sprite-alert-mask` | `mask`, the icon as a data URI | `'mask'` |
| `.sprite-alert-frag` | `background`, a fragment reference to the spritemap | `'bg-frag'` |

```html
<i class="icon sprite-alert"></i>
```

The classes set no size, so give the element a `width` and a `height` yourself. The `-frag` class references the `<view>` of the icon, so it is only written when [`output.view`](/options/output#output-view) is enabled.

## Using background-image directly

Even without a generated stylesheet, you can reference the spritemap from a `background-image`, with a fragment URL. Only the fragment works this way, not a data URI.

```css
.icon {
  background-image: url('/__spritemap#sprite-icon-name-view');
  background-size: contain;
  background-repeat: no-repeat;
}
```

::: tip Remember the `-view` suffix
A fragment URL in a `background-image` must end with `-view`. Without it, the browser displays the entire spritemap instead of the icon. See [`output.view`](/options/output#output-view) for more details.
:::

You can see all of this at work in the [examples](/examples).
