# Output options

## output

- **Type:** `boolean | string | object`
- **Default:** `true`

Controls the spritemap file written on build.

- A string is a shorthand for [`output.filename`](/options/output#output-filename).
- An object takes the options below.
- `false` writes no file on build.

With `false`, the route references in your source are left as they are. Two ways to use your icons remain: a [stylesheet](/guide/styles) of data URIs, and [`virtual:spritemap?raw`](/guide/virtual-spritemap#the-string-forms).

## output.filename

- **Type:** `string`
- **Default:** `'[name].[hash][extname]'`

Where the file is written, inside Vite's assets directory. It follows the [Rollup `assetFileNames` pattern](https://rollupjs.org/configuration-options/#output-assetfilenames), with the `[name]`, `[hash]`, `[ext]` and `[extname]` placeholders.

::: info
A hash length, as in `[hash:8]`, is not supported.
:::

## output.name

- **Type:** `string`
- **Default:** `'spritemap.svg'`

The name of the file. It is the key of the spritemap in the [manifest](/guide/backend-integration#in-production).

The name without its extension also fills the `[name]` placeholder of [`output.filename`](/options/output#output-filename). With the default filename, `output: { name: 'flags.svg' }` writes `flags.[hash].svg`.

## output.use

- **Type:** `boolean`
- **Default:** `true`

Inserts a `<use>` element per icon in the spritemap. This element draws the icon inside the spritemap itself, and a [`<view>`](/options/output#output-view) then frames it. Without it, a fragment has nothing to show.

This option doesn't affect the `<use>` tags of your own page. They reference the `<symbol>` of the icon, which is always generated, so this keeps working whatever the option is set to:

```html
<svg>
  <use xlink:href="/__spritemap#sprite-spiriit"></use>
</svg>
```

If you only reference your icons that way, turn this option off, along with [`output.view`](/options/output#output-view), to make the spritemap lighter.

## output.hrefAttribute

- **Type:** `'xlink:href' | 'href' | 'both'`
- **Default:** `'xlink:href'`

The attribute that references the sprite on the generated `<use>` elements, both in the spritemap and in the `?use` [Vue component](/guide/vue).

[SVG 2 removed the need for the `xlink` namespace](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/xlink:href), so `xlink:href` is deprecated in favor of `href`. You choose which one is written:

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

The `xmlns:xlink` namespace is only added to the root `<svg>` of the spritemap when `xlink:href` is written, so with `'xlink:href'` and `'both'`.

::: tip Browser support
Check the [`href` attribute browser compatibility table](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/href#svg.elements.a.href) before dropping `xlink:href`. If you need to support browsers that predate SVG 2, use `'both'` to keep the `xlink:href` fallback.
:::

## output.view

- **Type:** `boolean`
- **Default:** `true`

Inserts a `<view>` element per icon in the spritemap. It lets you reference an icon from an `<img>` tag or a CSS `background-image`:

```html
<img src="/__spritemap#sprite-spiriit-view" />
```

```css
.icon {
  background-image: url('/__spritemap#sprite-spiriit-view');
}
```

::: tip Why the `-view` suffix?
For each icon, the spritemap holds two elements a URL can point at:
- **A `<symbol>`**, such as `#sprite-icon-name`, for the `<use>` tags of your page. An `<img>` tag or a CSS `background-image` can't display it.
- **A `<view>`**, such as `#sprite-icon-name-view`, for the fragment URLs of `<img>` tags and CSS `background-image`. A `<view>` defines the viewBox that crops the spritemap to one icon. That's why the `-view` suffix is required there.
:::

A fragment also needs [`output.use`](/options/output#output-use) enabled.

Turn this option off to remove the `<view>` elements from the spritemap. The `-frag` classes of a [CSS stylesheet](/guide/styles#using-plain-css-classes) are removed with them.
