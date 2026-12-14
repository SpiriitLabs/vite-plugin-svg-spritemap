# Backend integration

Vite can [serve the assets](https://vite.dev/guide/backend-integration) of pages rendered by a backend, such as WordPress, Drupal or any other one.

> [!IMPORTANT]
> The plugin rewrites the spritemap URL in the files Vite processes. A template rendered by your backend is not one of them. In your templates, you have to write the right URL yourself, and it is not the same in dev and in build.

## In dev

The spritemap is served by the Vite dev server, at `http://localhost:5173/__spritemap` by default. An `<img>` can point straight at it:

```html
<img src="http://localhost:5173/__spritemap#sprite-spiriit-view" />
```

### `<use>` on another origin

A `<use>` [can't reference a file on another origin](https://oreillymedia.github.io/Using_SVG/extras/ch10-cors.html), and the dev server is a different origin from your backend. To work around it, enable the [`injectSvgOnDev`](/options/#injectsvgondev) option. The spritemap is then inlined in the page, and you reference the icon by its id alone:

```html
<svg>
  <use xlink:href="#sprite-spiriit"></use>
</svg>
```

The client script of the plugin does the inlining, and keeps the spritemap up to date when an icon changes. Vite adds this script to the HTML it processes, but it doesn't process the templates of your backend. So add it yourself, right before the closing `</body>` tag, **in dev only**:

```html
<script type="module" src="http://localhost:5173/@vite-plugin-svg-spritemap/client"></script>
```

### Styles served by the dev server

When the page comes from your backend and the styles come from the Vite dev server, set [`server.origin`](https://vite.dev/config/server-options#server-origin) to the address of the dev server. Vite's own backend guide recommends it.

The plugin uses this origin the way Vite does for its own assets. It adds it in front of:

- a spritemap URL in a stylesheet, including one written by a [mixin](/guide/styles)
- the URL that [`virtual:spritemap`](/guide/virtual-spritemap) exports

The browser then fetches the spritemap from the dev server, not from your backend.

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

A URL written as a string in a script is left as it is, as Vite does with its own. And a `<use>` still can't reference another origin, whatever its URL: see [above](#use-on-another-origin).

## In production

On build, the spritemap is written as an asset, with a hash in its name. To find its path from your backend, enable [`build.manifest`](https://vite.dev/config/build-options#build-manifest). The spritemap is listed in the manifest under its [`output.name`](/options/output#output-name), which is `spritemap.svg` by default.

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

The [server demo](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/server) puts all of this together. See the [examples](/examples).
