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
- Each icon is drawn from the spritemap the dev server serves. Its card shows the icon name, its dimensions, a `var` badge when the icon declares [variables](/guide/variables) (hover it to read their defaults), and the path of the source file (hover the card).
- A search field filters the icons of every spritemap by name. Press <kbd>/</kbd> to focus it.
- Clicking an icon copies it to the clipboard. **Copy as** chooses what is copied: the icon name (`spiriit`), a `<use>` snippet (`<svg><use href="/__spritemap#sprite-spiriit"/></svg>`) or the symbol id (`sprite-spiriit`).
- **Background** changes the background of the previews (theme, light, dark or checkerboard), so a white icon or one painted with `currentColor` stays visible.

The panel updates live when an svg is added, changed or deleted.

The panel exists only on the dev server, and only once Vite DevTools has set it up. Without DevTools, or with Vite 7, nothing changes.
