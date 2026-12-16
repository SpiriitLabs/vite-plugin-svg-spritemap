# Vite DevTools

With [Vite DevTools](https://devtools.vite.dev/guide/) enabled, the plugin adds an **SVG Spritemap** entry to the DevTools dock. It shows every spritemap of the project, with all of its icons in a grid.

Vite DevTools needs Vite 8.3 or later. Install it and enable it in your Vite config; the plugin needs no option of its own:

```bash
pnpm add -D @vitejs/devtools
```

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

## What the panel shows

- One section per spritemap, so [multiple instances](/guide/multiple-instances) share the same panel. Each section shows its [`route`](/options/#route) and its icon count, and can be collapsed.
- Each icon is drawn from the spritemap the dev server serves. Its card shows the icon name and its dimensions, a `2 vars` chip when the icon declares [variables](/guide/variables), and a `color` chip when it paints with `currentColor`.
- A search field filters the icons of every spritemap by name. Press <kbd>/</kbd> to focus it. A search also opens the collapsed sections that have a match.
- **Background** changes the background of the previews (theme, light, dark or checkerboard), so a white icon or one painted with `currentColor` stays visible.
- The **Settings** button opens the less frequent choices: **Copy as** (see below), **Card size** (small, medium or large) and **Copy formats**.

The panel remembers these choices in the browser.

The panel updates live when an svg is added, changed or deleted.

The panel exists only on the dev server, and only once Vite DevTools has set it up. Without DevTools, or with Vite 7, nothing changes.

## Copying an icon

Each card has a copy button at its top right corner. It appears when you hover or focus the card, and is always visible on a touch screen. **Copy as**, under **Settings**, chooses what it copies:

| Copy as | What is copied |
| --- | --- |
| Name | `spiriit` |
| `<use>` | `<svg><use href="/__spritemap#sprite-spiriit"/></svg>` |
| Symbol id | `sprite-spiriit` |
| `<img>` | `<img src="/__spritemap#sprite-spiriit-view" width="118" height="38" alt="">` |
| CSS | `url('/__spritemap#sprite-spiriit-view')` |

`<img>` and CSS use the `-view` fragment, so they are only offered when [`output.view`](/options/output#output-view) and [`output.use`](/options/output#output-use) are enabled.

**Copy as** can also offer the other formats of the [details](#details-of-an-icon): the mixin and the Vue component and imports. They start out of it: turn them on in [Copy formats](#copy-formats). A card copies them without the values you typed in the details. On a spritemap that lacks the format, a card copies `<use>` instead (`?use` for `?view`).

### Copy formats

**Copy formats**, under **Settings**, lists every format the project offers, with two checkboxes each:

- **Copy as** chooses the formats offered by **Copy as**, any of them included. Hide the one it uses, and **Copy as** moves to the first one left. The last one can't be hidden, so the copy button of a card always has a format.
- **Details** chooses the rows shown in the details of an icon.

The arrows of a row move it up or down, in **Copy as** and in the details alike. **Reset formats** puts back the default order and every format.

## Details of an icon

Click a card to show its details in the column on the right. The column is always there, so the cards don't move when you open one. Until you pick an icon, it lists the keyboard keys. Click the card again, or press <kbd>Esc</kbd>, to close the details.

In a frame narrower than 720px, the details open in a sheet at the bottom instead, over the cards.

The details show:

- the path of the source file (click it to copy it), the dimensions and the viewBox
- a button that opens the source file in your editor, next to its path
- a large preview
- every copy format you haven't hidden, one per row, in the order you chose. Click a row to copy it, whatever **Copy as** is set to.

The file opens through the dev server, in the editor Vite finds running or the one the `LAUNCH_EDITOR` environment variable names, as a click on the Vite error overlay does. The editor has to be startable from the command line: when nothing opens, the terminal of the dev server says why.

When the spritemap generates a [stylesheet](/guide/styles) with a mixin, one more row holds the call of the mixin for this icon, in the language of the stylesheet: `@include sprite('spiriit');`.

In a project that uses [`@vitejs/plugin-vue`](/guide/vue), three more rows load the icon as a component:

| Row | What is copied |
| --- | --- |
| Component | `<IconSpiriit />` |
| `?use` | `import IconSpiriit from '/src/icons/spiriit.svg?use'` |
| `?view` | `import IconSpiriitView from '/src/icons/spiriit.svg?view'` |

The component is named `Icon` followed by the icon name in PascalCase. The path starts from the Vite root, so the import works from any file of the project, even for an icon outside the root (`/../shared/icons/spiriit.svg?use`). The `?view` row needs [`output.view`](/options/output#output-view) and [`output.use`](/options/output#output-use).

### Variables

For an icon that declares variables, the panel lists each one, with its default as the placeholder of its field. A color swatch shows when the value is a color.

Type a value in a field to try it out. The large preview updates as you type, the way a `<use>` element takes the custom properties you set on it at runtime. A color field also has a picker.

- The mixin row follows your values: `@include sprite('spiriit', $variables: ('accent': #e11d48));`.
- So does the Vue component row: `<IconSpiriit :style="{ '--accent': '#e11d48' }" />`.
- **Copy CSS** copies the values you typed as custom property declarations, such as `--accent: #e11d48;`. Until you type one, the button reads **Copy defaults as CSS** and copies the defaults.
- A typed field shows its default next to its name. Click it to go back to the default.
- **Reset** clears everything you typed.

Your values stay in place when the icon changes on disk. They are not saved anywhere else.

If the spritemap is built with [`variables.spritemap: 'resolve'`](/options/#variables-spritemap), the defaults are already baked into it, so the preview can't show another value. The panel still lists the variables and says so.

### `currentColor`

An icon that paints with `currentColor` takes the text color of the place where you use it. The panel finds these icons, whether `currentColor` is written in an attribute, in a `style` attribute, in a `<style>` element or as the default of a variable, as in `stroke="var(--stroke, currentColor)"`.

Their details have a **Color** field above the variables. Until you type a value, the preview uses its own text color, which follows **Background**. Type a color or pick one, and the preview is drawn with it, the way the icon follows the `color` of your own CSS through a `<use>`.

- A variable that defaults to `currentColor` follows the color you typed, until you give that variable a value of its own.
- **Copy CSS** adds the color as a `color: #e11d48;` declaration, before the custom properties.
- The Vue component row adds it to its `style`, where the icon picks it up as `currentColor`.
- **Reset** clears it with the rest.

The mixin row doesn't change: inside a data URI, `currentColor` is not your text color. See the [tip about `currentColor`](/guide/variables#declaring-a-variable).

## Keyboard

| Key | Action |
| --- | --- |
| <kbd>/</kbd> | Focus the search field |
| <kbd>↓</kbd> in the search field | Move to the first icon |
| <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> | Move between icons |
| <kbd>Home</kbd> / <kbd>End</kbd> | Go to the first or the last icon |
| <kbd>Enter</kbd> | Open or close the details of the focused icon |
| <kbd>C</kbd> | Copy the focused icon |
| <kbd>E</kbd> | Open the focused icon in your editor |
| <kbd>Esc</kbd> | Clear the search, or close the details |
