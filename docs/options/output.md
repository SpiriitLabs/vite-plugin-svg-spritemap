# Output options

## output

- **Type:** `boolean | string | object`
- **Default:** `true`

Controls the spritemap file emitted on build. As a string, it is a shorthand for [`output.filename`](/options/output#output-filename). As an object, it takes the options below.

Set to `false` to emit no file on build. Route references are then left as they are, which leaves a [stylesheet](/guide/styles) of data URIs and [`virtual:spritemap?raw`](/guide/virtual-spritemap#the-string-forms) as the ways to use your icons.

## output.filename

- **Type:** `string`
- **Default:** `'[name].[hash][extname]'`

The destination of the file, inside Vite's assets directory. It follows the [Rollup `assetFileNames` pattern](https://rollupjs.org/configuration-options/#output-assetfilenames) with the `[name]`, `[hash]`, `[ext]` and `[extname]` placeholders.

::: info
A hash length, as in `[hash:8]`, is not supported.
:::

## output.name

- **Type:** `string`
- **Default:** `'spritemap.svg'`

The name of the file, which is its key in the [manifest](/guide/backend-integration#in-production). Its base name (extension stripped) also fills the `[name]` token in [`output.filename`](/options/output#output-filename), so with the default filename `output: { name: 'flags.svg' }` emits `flags.[hash].svg`.

## output.use

- **Type:** `boolean`
- **Default:** `true`

Insert a `<use>` element per icon in the spritemap. It is what draws the icon inside the spritemap itself, for a [`<view>`](/options/output#output-view) to frame: without it, a fragment has nothing to show.

A `<use>` tag in your own page references the `<symbol>` of the icon, which is always generated, so it keeps working whatever this option is set to:

```html
<svg>
  <use xlink:href="/__spritemap#sprite-spiriit"></use>
</svg>
```

Disable this option, along with [`output.view`](/options/output#output-view), to lighten the spritemap when you only reference your icons that way.

## output.hrefAttribute

- **Type:** `'xlink:href' | 'href' | 'both'`
- **Default:** `'xlink:href'`

Which attribute(s) are used to reference the sprite on the generated `<use>` elements, both in the spritemap and in the `?use` [Vue component](/guide/vue).

[SVG 2 removed the need for the `xlink` namespace](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xlink:href), so `xlink:href` is deprecated in favor of `href`. This option lets you choose:

| Value | Output | Use case |
| --- | --- | --- |
| `'xlink:href'` | `<use xlink:href="#sprite-id">` | Legacy (default) |
| `'href'` | `<use href="#sprite-id">` | Browsers supporting SVG 2 |
| `'both'` | `<use href="#sprite-id" xlink:href="#sprite-id">` | Modern with legacy fallback |

```ts
VitePluginSvgSpritemap('./src/icons/*.svg', {
  output: {
    hrefAttribute: 'both',
  },
})
```

The `xmlns:xlink` namespace is added to the root `<svg>` of the spritemap only when `xlink:href` is emitted (i.e. for `'xlink:href'` and `'both'`).

::: tip Browser support
Check the [`href` attribute browser compatibility table](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/href#svg.elements.a.href) before dropping `xlink:href`. If you need to support browsers that predate SVG 2, use `'both'` to keep the `xlink:href` fallback.
:::

## output.view

- **Type:** `boolean`
- **Default:** `true`

Insert a `<view>` element per icon in the spritemap, allowing you to reference an icon from an `<img>` tag or a CSS `background-image`:

```html
<img src="/__spritemap#sprite-spiriit-view" />
```

```css
.icon {
  background-image: url('/__spritemap#sprite-spiriit-view');
}
```

::: tip Why the `-view` suffix?
The spritemap holds two elements a URL can point at for each icon:
- **`<symbol>` elements** (e.g., `#sprite-icon-name`): for the `<use>` tags of your page. They cannot be displayed by an `<img>` tag or a CSS `background-image`.
- **`<view>` elements** (e.g., `#sprite-icon-name-view`): for fragment URLs in `<img>` tags and CSS `background-image`. A `<view>` defines the viewBox that crops the spritemap to the referenced icon, which is why the `-view` suffix is required there.
:::

A fragment needs [`output.use`](/options/output#output-use) enabled too. Disable this option to remove the `<view>` elements from the spritemap, which also drops the `-frag` classes of a [CSS stylesheet](/guide/styles#using-plain-css-classes).
