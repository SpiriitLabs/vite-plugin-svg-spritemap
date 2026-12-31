# Vite DevTools

With [Vite DevTools](https://devtools.vite.dev/guide/) enabled, the plugin adds an **SVG Spritemap** entry to the DevTools dock: every icon of every spritemap, to search, preview and copy.

![The SVG Spritemap panel: the icon grid, with the details of an icon open on the right](/devtools/panel-light.webp){.light-only}
![The SVG Spritemap panel: the icon grid, with the details of an icon open on the right](/devtools/panel-dark.webp){.dark-only}

## Setup

Vite DevTools needs Vite 8.3 or later. Install it along with the panel, which is a package of its own so that only the projects that use it download it:

::: code-group
```bash [npm]
npm i -D @vitejs/devtools @spiriit/vite-devtools-svg-spritemap
```
```bash [yarn]
yarn add -D @vitejs/devtools @spiriit/vite-devtools-svg-spritemap
```
```bash [pnpm]
pnpm add -D @vitejs/devtools @spiriit/vite-devtools-svg-spritemap
```
```bash [Bun]
bun add -D @vitejs/devtools @spiriit/vite-devtools-svg-spritemap
```
:::

Then enable DevTools in your Vite config. The plugin finds the panel by itself, so there is nothing to add for it:

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'
import { defineConfig } from 'vite'

export default defineConfig({
  devtools: {
    // `true` also starts DevTools after `vite build`
    apply: 'serve',
  },
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg'),
  ],
})
```

Without DevTools, or with Vite 7, nothing changes.

::: tip Install the panel from the dock
When the panel is missing, `@vitejs/devtools` 0.9.2 or later shows an **SVG Spritemap** entry that installs it for you. Restart the dev server afterwards. DevTools also tells you to add the package to your Vite config: this one doesn't need it.
:::

To turn the panel off, or to leave a spritemap out of it, set the [`devtools`](/options/#devtools) option to `false`.

## Using the panel

- **Search** icons by name, across every spritemap.
- **Copy** an icon with the button at the top right corner of its card.
- **Click** a card to open its details: the source file, a button to open it in your editor, a large preview and every copy format, each copied in one click.
- **Background** switches the previews between theme, light, dark and checkerboard, so a white or `currentColor` icon stays visible.

The panel updates live when an svg is added, changed or deleted.

## Copy formats

| Format | Example | Needs |
| --- | --- | --- |
| Name | `spiriit` | |
| Symbol id | `sprite-spiriit` | |
| `<use>` | `<svg><use href="/__spritemap#sprite-spiriit"/></svg>` | an [`output`](/options/output) |
| `<img>` | `<img src="/__spritemap#sprite-spiriit-view" width="118" height="38" alt="">` | [`output.view`](/options/output#output-view) and [`output.use`](/options/output#output-use) |
| CSS | `url('/__spritemap#sprite-spiriit-view')` | [`output.view`](/options/output#output-view) and [`output.use`](/options/output#output-use) |
| Mixin | `@include sprite('spiriit');` | a [stylesheet](/guide/styles) |
| Component | `<IconSpiriit />` | [`@vitejs/plugin-vue`](/guide/vue) |
| `?use` | `import IconSpiriit from '/src/icons/spiriit.svg?use'` | [`@vitejs/plugin-vue`](/guide/vue) |
| `?view` | `import IconSpiriitView from '/src/icons/spiriit.svg?view'` | [`@vitejs/plugin-vue`](/guide/vue), `output.view` and `output.use` |

Less and Stylus leave an icon out of the stylesheet when they [can't hold its id](/options/#special-characters-in-an-id). Such an icon has no Mixin format.

**Settings** chooses the format the copy button of a card uses (**Copy as**), the card size, and which formats are offered by the copy button and listed in the details:

<img class="light-only" src="/devtools/settings-light.webp" width="321" alt="The Settings popover: Copy as, Card size, and the list of copy formats with a Copy as and a Details checkbox each">
<img class="dark-only" src="/devtools/settings-dark.webp" width="321" alt="The Settings popover: Copy as, Card size, and the list of copy formats with a Copy as and a Details checkbox each">

Vite DevTools saves your choices in `~/.vite/devtools`, so they stay when the port of the dev server changes. Some apply to all your projects, the others to the current one:

| Setting | Saved for |
| --- | --- |
| Background | All projects |
| Card size | All projects |
| Width of the details | All projects |
| Copy as | Each project |
| Order of the copy formats | Each project |
| Formats offered in Copy as and in the details | Each project |
| Collapsed sections | Each project |

## Variables and `currentColor`

For an icon that declares [variables](/guide/variables), the details list each one with its default. Type a value to try it in the preview: the Mixin and Component rows follow it, and **Copy CSS** copies your values as custom properties (`--accent: #e11d48;`). With [`variables.spritemap: 'resolve'`](/options/#variables-spritemap), the defaults are baked into the spritemap, so the preview can't show another value.

For an icon that paints with `currentColor`, a **Color** field sets the text color of the preview, as the `color` of your own CSS would.

## Keyboard

| Key | Action |
| --- | --- |
| <kbd>/</kbd> | Focus the search field |
| <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Home</kbd> <kbd>End</kbd> | Move between icons |
| <kbd>Enter</kbd> | Open or close the details of the focused icon |
| <kbd>C</kbd> | Copy the focused icon |
| <kbd>E</kbd> | Open the focused icon in your editor |
| <kbd>Esc</kbd> | Clear the search, or close the details |

The editor opens as it does from the Vite error overlay: if nothing opens, set the [`LAUNCH_EDITOR`](https://github.com/vitejs/launch-editor#custom-editor-support) environment variable.
