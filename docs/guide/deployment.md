# Deployment

On build, the spritemap is written as a regular Vite asset, and every [`/__spritemap`](/options/#route) reference in your HTML, CSS and JavaScript is rewritten to its final URL. In dev, the plugin serves the same route itself. If your site is served from the domain root, there is nothing to configure.

## Serving from a sub-path

Set Vite's [`base`](https://vite.dev/config/shared-options#base) to the path your site is served from. The rewritten URL follows it.

```ts
// vite.config.js / vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default {
  base: '/my-repo/',
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ]
}
```

Keep writing the plain route in your source. The build does the rest.

```html
<!-- your source -->
<svg><use xlink:href="/__spritemap#sprite-spiriit"></use></svg>

<!-- build output -->
<svg><use xlink:href="/my-repo/assets/spritemap.87d0f5c1.svg#sprite-spiriit"></use></svg>
```

The dev server also serves the spritemap behind the base, at `/my-repo/__spritemap`.

## A relative base

`base: './'` is the exception. The spritemap is one file, referenced from three kinds of files. A relative URL starts from a different place in each of them:

| Referenced from | The URL is relative to |
| --- | --- |
| an HTML page | the page's own directory, which differs from one page to the next |
| a stylesheet | the CSS file's directory, usually `assets/` |
| a script | the current document URL, which changes with client-side routing |

No relative path is correct in all three. So with a relative base, the plugin writes a URL that starts at the domain root: `/assets/spritemap.<hash>.svg`.

This is the right value for a site served from the domain root. It is also what makes SvelteKit work, because its client build sets `base: './'`.

::: warning A relative base does not follow a sub-path
If you deploy to a sub-directory with `base: './'`, the spritemap URL still points at the domain root. Set the sub-path as the `base` instead, as shown above.
:::

## Serving the spritemap yourself

If a backend renders your pages, Vite doesn't process them. Nothing is rewritten, and you have to build the URL yourself. See [Backend integration](/guide/backend-integration).
