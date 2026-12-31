[![npm](https://img.shields.io/npm/v/@spiriit/vite-plugin-svg-spritemap)](https://www.npmjs.com/package/@spiriit/vite-plugin-svg-spritemap) [![node-current](https://img.shields.io/node/v/@spiriit/vite-plugin-svg-spritemap)](https://nodejs.org/) [![Coverage Status](https://coveralls.io/repos/github/SpiriitLabs/vite-plugin-svg-spritemap/badge.svg?branch=main)](https://coveralls.io/github/SpiriitLabs/vite-plugin-svg-spritemap?branch=main)

<p align="center">
  <img src="https://raw.githubusercontent.com/SpiriitLabs/vite-plugin-svg-spritemap/main/docs/public/logo.svg" width="160" height="160" alt="vite-plugin-svg-spritemap logo">
</p>

# [vite-plugin-svg-spritemap](https://spiriitlabs.github.io/vite-plugin-svg-spritemap)

> This plugin supports Vite 7 and 8.

This Vite plugin packs your SVG files into a single SVG [spritemap](https://css-tricks.com/svg-sprites-use-better-icon-fonts/), with a `<symbol>`, a `<view>` and a `<use>` for each file. It can also generate a stylesheet (CSS, SCSS, Stylus or Less) to use the sprites directly in your styles, as data URIs or SVG fragments.

> [!NOTE]
> This plugin is inspired by [svg-spritemap-webpack-plugin](https://github.com/cascornelissen/svg-spritemap-webpack-plugin) for Webpack.

## 🚀 Features

- ⚡ Fully integrated in your Vite environment
- 📦 Pack your SVG files in one ([spritemap](https://css-tricks.com/svg-sprites-use-better-icon-fonts/)) file
- ✨ Use your SVG in `<svg>` or `<img>` tags and also directly in your CSS/SCSS/Stylus/Less
- 🍕 Import an icon as a [Vue component](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/vue)
- 🔗 Reach the sprite from anywhere with [`virtual:spritemap`](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/virtual-spritemap)
- 🎨 Theme an icon per usage with [variables](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/variables)
- 🛡️ Generate [TypeScript types](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/options/#types) for your icon names
- 🔥 HMR support
- 🧰 Browse and copy every icon from [Vite DevTools](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/devtools), with an optional panel
- ⚙️ Optimize your SVGs with SVGO or OXVG

## 📦 Install

```shell
npm i -D @spiriit/vite-plugin-svg-spritemap

# yarn
yarn add -D @spiriit/vite-plugin-svg-spritemap

# pnpm
pnpm add -D @spiriit/vite-plugin-svg-spritemap

# bun
bun add -D @spiriit/vite-plugin-svg-spritemap
```

## 👨‍💻 Quick start

Put your icons in one folder, `src/icons` below, and pass a glob matching them as the first argument.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ]
}
```

The spritemap is now served at the route `/__spritemap`. The id of an icon is its file name, with the `sprite-` prefix in front. So `src/icons/spiriit.svg` is `sprite-spiriit`. On build, every reference to that route in a file Vite processes is rewritten to the emitted file.

By default, the spritemap supports both methods below. You can change that with the options.

**SVG**

```html
<svg>
  <use xlink:href="/__spritemap#sprite-spiriit"></use>
</svg>
```

For compatibility, the generated spritemap uses the deprecated `xlink:href` attribute in its `<use>` tags by default. With the [`output.hrefAttribute`](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/options/output.html#output-hrefattribute) option (`'xlink:href' | 'href' | 'both'`), you can switch to the standard `href` attribute, or write both and keep `xlink:href` as a fallback.

**Img**

Add the suffix `-view` to reference the icon as a fragment, in an `<img>` tag or a CSS `background-image`.

```html
<img src="/__spritemap#sprite-spiriit-view" />
```

## 📚 Documentation

For more information, check the [vite-plugin-svg-spritemap documentation](https://spiriitlabs.github.io/vite-plugin-svg-spritemap). It covers everything from getting started to advanced topics.

## 👨‍💼 License

MIT
