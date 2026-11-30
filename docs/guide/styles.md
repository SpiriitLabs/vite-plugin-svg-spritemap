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

The plugin writes that file itself and rewrites it whenever an icon changes, so do not edit it by hand. Load it from your own styles, and do not forget to [load those](https://vite.dev/guide/features#css) through Vite.

## Using SCSS/Less/Stylus mixins

The `sprite` mixin emits one icon on the element, as a `background` by default:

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
`@use './spritemap' as *` loads the mixin and the map without a namespace. With one, as the [variables guide](/guide/variables) writes it (`@use './spritemap' as sprite`), they become `sprite.sprite()` and `sprite.$sprites`. The legacy `@import` still works, but Sass has deprecated it.
:::

### Mixin arguments

The mixin takes the sprite name and five optional arguments. All three languages accept the same set, and each value can be written quoted or bare.

| Argument | Values | Default | Effect |
| --- | --- | --- | --- |
| `$name` | a sprite id | required | which icon to emit |
| `$include-size` | `false`, `true`, `'box'` | `false` | `true` adds `<mode>-size`, `'box'` sets `width` and `height` instead |
| `$type` | `'uri'`, `'fragment'` | `'uri'` | an inlined data URI, or a fragment reference to the spritemap |
| `$mode` | a property name | `'background'` | the property to emit the icon on, `'mask'` among them |
| `$route` | a url | the [`route`](/options/#route) option | the spritemap a `'fragment'` points at |
| `$variables` | a map, a list of pairs in Less | empty | per-call-site [variable](/guide/variables) overrides |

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

To make an icon's colors or stroke widths overridable per call site, check the [variables](/guide/variables) guide.

### The sprites map

Next to the mixin, the stylesheet declares a `sprites` map holding each icon's data URI (`uri`), `width` and `height`. Loop over it to emit every icon at once, or read a size from it:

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

Sizes are written in pixels by default, see [`styles.sizes`](/options/styles#styles-sizes) to output `em` or `rem` instead.

The names of the mixin and of the map, and what the stylesheet holds, can all be changed: see [Customize styles output](/guide/customize-styles-output).

## Using plain CSS classes

With a `.css` filename there is no mixin. The plugin writes classes instead, three per icon, named after the [`prefix`](/options/#prefix) and the icon:

| Class | Declaration | [`include`](/options/styles#styles-include) entry |
| --- | --- | --- |
| `.sprite-alert` | `background`, the icon as a data URI | `'bg'` |
| `.sprite-alert-mask` | `mask`, the icon as a data URI | `'mask'` |
| `.sprite-alert-frag` | `background`, a fragment reference to the spritemap | `'bg-frag'` |

```html
<i class="icon sprite-alert"></i>
```

The classes set no size, so give the element a `width` and a `height` of your own. The `-frag` class is only written when [`output.view`](/options/output#output-view) is enabled, since it references the `<view>` of the icon.

## Using background-image directly

Without generating any stylesheet, you can still reference the spritemap from a `background-image` with a fragment URL. A data URI is not available this way, only the fragment.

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
