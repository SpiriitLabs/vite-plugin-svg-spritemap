# Backend integration

Vite can [serve the assets](https://vite.dev/guide/backend-integration) of pages rendered by a backend, so you can connect it with WordPress, Drupal or any other one.

> [!IMPORTANT]
> The plugin rewrites the spritemap URL in the files Vite processes, and a template rendered by your backend is not one of them. There, you have to write the right URL yourself, and it differs between dev and build.

## In dev

The spritemap is served by the Vite dev server, at `http://localhost:5173/__spritemap` by default. An `<img>` can point straight at it:

```html
<img src="http://localhost:5173/__spritemap#sprite-spiriit-view" />
```

### `<use>` on another origin

A `<use>` [cannot reference a file on another origin](https://oreillymedia.github.io/Using_SVG/extras/ch10-cors.html), and the dev server is one. Enable the [`injectSvgOnDev`](/options/#injectsvgondev) option to have the spritemap inlined in the page instead, and reference the icon by its id alone:

```html
<svg>
  <use xlink:href="#sprite-spiriit"></use>
</svg>
```

The plugin's client script is what inlines the spritemap, and what keeps it up to date when an icon changes. Vite adds it to the HTML it processes, which is not the case of your backend's templates, so add it yourself right before the closing body tag (**only on dev**):

```html
<script type="module" src="http://localhost:5173/@vite-plugin-svg-spritemap/client"></script>
```

### Styles served by the dev server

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

A url written as a string in a script is left as it is, as Vite leaves its own. And a `<use>` cannot reference another origin, whatever its url: see [above](#use-on-another-origin).

## In production

On build, the spritemap is emitted as a hashed asset. Enable [`build.manifest`](https://vite.dev/config/build-options#build-manifest) to find its path from your backend: the spritemap is listed in the manifest under its [`output.name`](/options/output#output-name), `spritemap.svg` by default.

```json
{
  "spritemap.svg": {
    "file": "assets/spritemap.95b4c41a.svg",
    "src": "spritemap.svg"
  }
}
```

Build the URL from that `file`, the same way you do for your scripts and styles:

```html
<svg>
  <use xlink:href="https://my-cool-website.com/dist/assets/spritemap.95b4c41a.svg#sprite-spiriit"></use>
</svg>
```

The [server demo](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/server) puts all of this together, see the [examples](/examples).
