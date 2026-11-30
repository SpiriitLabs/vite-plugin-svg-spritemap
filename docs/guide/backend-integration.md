# Backend integration

ViteJS can be used to [serve assets](https://vitejs.dev/guide/backend-integration.html). So, you can connect ViteJS with WordPress, Drupal or any kind of backend.

> [!IMPORTANT]
> To make `vite-plugin-svg-spritemap` work with this kind of environment, you will need to handle the right URL inside your backend if you are on dev or build.

For example, with `<use>` on dev, using directly the id of the svg (with the [`injectSvgOnDev`](/options/#injectsvgondev) option).

```html
<svg>
  <use xlink:href="#sprite-spiriit"></use>
</svg>
```

And in production, by putting the correct URL manually thanks to [the manifest.json file](https://vitejs.dev/guide/backend-integration.html) information:
```html
<svg>
  <use xlink:href="https://my-cool-website.com/dist/assets/spritemap.95b4c41a.svg#sprite-spiriit"></use>
</svg>
```

## Styles served by the dev server

When the page comes from your backend and the styles from the Vite dev server, set [`server.origin`](https://vite.dev/config/server-options#server-origin) to the dev server's address, as Vite's own backend guide recommends. The plugin applies it like Vite does for its own assets: a spritemap url in a stylesheet (a [mixin](/guide/styles) included) and the url [`virtual:spritemap`](/guide/virtual-spritemap) exports are prefixed with it, so the browser fetches the spritemap from the dev server rather than from your backend.

```ts
export default defineConfig({
  server: {
    origin: 'http://localhost:5173',
  },
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ],
})
```

A url written as a string in a script is left as it is, as Vite leaves its own. And a `<use>` cannot reference another origin, whatever its url: see below.

## `<use>` on another origin

To prevent [CORS issue with SVG](https://oreillymedia.github.io/Using_SVG/extras/ch10-cors.html) and `<use>`, you can use the [`injectSvgOnDev`](/options/#injectsvgondev) option. Don't forget to add the HMR script directly above your close body (**only on dev**) if vite is not processing your index HTML file.

```html
<script type="module" src="http://localhost:5173/@vite-plugin-svg-spritemap/client"></script>
```

You can see an example of backend integration in the server example folder [examples](/examples).
