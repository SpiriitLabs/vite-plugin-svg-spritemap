# @spiriit/vite-devtools-svg-spritemap

The [Vite DevTools](https://devtools.vite.dev/guide/) panel of [vite-plugin-svg-spritemap](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap): search, preview and copy every icon of your spritemaps.

## Install

It needs Vite 8.3 or later, with `@spiriit/vite-plugin-svg-spritemap` already in your config.

```shell
npm i -D @vitejs/devtools @spiriit/vite-devtools-svg-spritemap
```

Enable Vite DevTools, then restart the dev server:

```ts
// vite.config.js / vite.config.ts
export default {
  devtools: {
    apply: 'serve',
  },
}
```

There is nothing else to add: `@spiriit/vite-plugin-svg-spritemap` finds this package and loads it. Its [`devtools`](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/options/#devtools) option turns the panel off.

See the [Vite DevTools guide](https://spiriitlabs.github.io/vite-plugin-svg-spritemap/guide/devtools) for what the panel does.

## License

MIT
