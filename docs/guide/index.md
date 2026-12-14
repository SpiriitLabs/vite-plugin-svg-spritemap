# Getting started

`vite-plugin-svg-spritemap` packs your `.svg` files into a single SVG [spritemap](https://css-tricks.com/svg-sprites-use-better-icon-fonts/). That means one file, one request, and every icon reachable by its id.

In the spritemap, each icon becomes a `<symbol>`, which you reference with `<use>`, and a `<view>`, which you reference from an `<img>` or from CSS. The plugin can also generate a stylesheet (CSS, SCSS, Stylus or Less) to use the icons as backgrounds and masks.

## Features

- ⚡ Fully integrated in your Vite environment
- 📦 Pack your SVG files in one ([spritemap](https://css-tricks.com/svg-sprites-use-better-icon-fonts/)) file
- ✨ Use your SVGs in `<svg>` or `<img>` tags, and directly in your CSS/SCSS/Stylus/Less
- 🍕 Import an icon as a [Vue component](/guide/vue)
- 🔗 Reach the sprite from anywhere with [`virtual:spritemap`](/guide/virtual-spritemap)
- 🎨 Theme an icon per usage with [variables](/guide/variables)
- 🛡️ Generate [TypeScript types](/options/#types) for your icon names
- 🔥 HMR support
- ⚙️ Optimize your SVGs with [SVGO](/options/#svgo) or [OXVG](/options/#oxvg)

## Install

**Requirements**

- Vite 7 or 8
- Node 20, or Node 22 and above

::: code-group

```bash [npm]
npm i -D @spiriit/vite-plugin-svg-spritemap
```

```bash [Yarn]
yarn add -D @spiriit/vite-plugin-svg-spritemap
```

```bash [pnpm]
pnpm add -D @spiriit/vite-plugin-svg-spritemap
```

```bash [Bun]
bun add -D @spiriit/vite-plugin-svg-spritemap
```

:::

## Basic Usage

Put your icons in one folder, `src/icons` below, and pass a glob matching them as the first argument. An array of globs works too.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ]
}
```

The spritemap is now served at the route [`/__spritemap`](/options/#route). The id of an icon is its file name, with the [`sprite-`](/options/#prefix) prefix in front. So `src/icons/spiriit.svg` is `sprite-spiriit`.

Write that route as it is in your HTML, CSS and JavaScript:

- **In dev**, the plugin serves the spritemap at that URL.
- **On build**, the plugin rewrites every reference it finds in a file Vite processes. The reference then points at the emitted file, with its hash. If the site is served from a sub-path, the URL follows Vite's `base` (see [Deployment](/guide/deployment)).

## Using an icon {#access-sprite}

By default, the spritemap holds everything the methods below need: a `<symbol>` per icon for the `<svg>` tag, plus a `<view>` and a `<use>` per icon for fragments (the URLs that end with `-view`).

### With `<svg>` tag

Reference the route, [`/__spritemap`](/options/#route) by default, followed by `#`, the [`prefix`](/options/#prefix) and the name of the icon.

```html
<svg>
  <use xlink:href="/__spritemap#sprite-spiriit"></use>
</svg>
```

Prefer this method when the icon has to follow the style of the page. A `<use>` inherits `currentColor` and CSS custom properties, and that is what lets you theme [variables](/guide/variables) at runtime.

### With `<img>` tag

An `<img>` points at the same route. Add the `-view` suffix after the name of the icon.

```html
<img src="/__spritemap#sprite-spiriit-view" />
```

Under the hood, the spritemap draws each icon with a `<use>` tag and frames it with a `<view>` tag. If you never use fragments, you can leave both out with the [`output.use`](/options/output#output-use) and [`output.view`](/options/output#output-view) options.

### With `background-image` CSS

The same fragment URL works in a CSS `background-image`:

```css
.icon {
  background-image: url('/__spritemap#sprite-spiriit-view');
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}
```

To inline the icon as a data URI instead, or to use it as a mask, generate a [stylesheet](/guide/styles).

::: info Always use the `-view` suffix outside of `<use>`
In an `<img>` tag or a `background-image`, the anchor must end with `-view`. Without it, the browser displays the entire spritemap instead of the icon.

- ✅ Correct: `url('/__spritemap#sprite-spiriit-view')`
- ❌ Incorrect: `url('/__spritemap#sprite-spiriit')` (shows the entire spritemap)

Why? A `<symbol>` (no suffix) can only be displayed through a `<use>` tag. A `<view>` (with `-view`) defines the area of the spritemap that a fragment URL shows. See [`output.view`](/options/output#output-view) for more details.
:::

### From JavaScript

The three methods above write the route in your source, and the plugin rewrites it. When you need the URL as a value instead, import it:

```js
import spritemap from 'virtual:spritemap'

useElement.setAttribute('href', spritemap.href('spiriit'))
```

Use this in a component library, in another package of your workspace, or with a framework that has no loader of its own. See [virtual:spritemap](/guide/virtual-spritemap).

## Going further

The second argument is an object of options. They control the spritemap, the generated stylesheet and the generated types. The plugin tries to cover as many use cases as possible, so see the [options](/options/) for the full list.

Where to go next:

- [Styles](/guide/styles) to use your icons from CSS, SCSS, Stylus or Less
- [Variables](/guide/variables) to theme an icon per usage
- [Deployment](/guide/deployment) to serve the spritemap from a sub-path

And for the less common setups:

- [JavaScript API](/guide/virtual-spritemap) to reach the sprite from JavaScript, another package or a monorepo
- [Variables in depth](/guide/variables-in-depth)
- [Styles inside an icon](/guide/styles-inside-an-icon)
- [Backend integration](/guide/backend-integration)
- [Vue/Nuxt](/guide/vue)
- [Customize styles output](/guide/customize-styles-output)
- [Multiple instances](/guide/multiple-instances)
