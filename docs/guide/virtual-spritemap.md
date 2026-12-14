# JavaScript API

Every example in [Getting started](/guide/) writes the route by hand, as in `/__spritemap#sprite-vite`, and lets the plugin rewrite it. That works as long as the reference is in a file Vite processes for your app.

Sometimes you need the URL as a value instead:

- the icon name comes from data
- the component lives in another package of your workspace
- the component belongs to a library published on npm

For these cases, import `virtual:spritemap`:

```js
import spritemap from 'virtual:spritemap'

useElement.setAttribute('href', spritemap.href('vite'))
```

You don't hardcode a route, and there is nothing to keep in sync with the config. The same import works in dev, in build, under a [`base`](/guide/deployment) and with server-side rendering.

## What it exports

```js
import spritemap from 'virtual:spritemap'
```

| Property | Type | Value |
| --- | --- | --- |
| `url` | `string` | The URL the spritemap is served at |
| `name` | `string` | The [`route.name`](/options/#route) of the instance |
| `prefix` | `string` | The [`prefix`](/options/#prefix) option. `href` already adds it for you |
| `icons` | `string[]` | The icon ids, sorted and **without the prefix** |
| `href` | `(icon: string) => string` | `url#<prefix><icon>`, ready for a `<use>` reference |

`url` is not the raw route. It is the address the browser can fetch right now:

- **In dev**, the [`base`](/guide/deployment) is applied and a `__<hash>` suffix is added, as in `/__spritemap__d016ad75`. The hash changes with the icons, so an edited icon is never served from the browser cache.
- **In build**, it is the path of the emitted file, with its hash and the base: `/assets/spritemap.d016ad75.svg`.

`icons` holds the same names, in the same order, as the [generated `Icons` type](/options/#types). The two always match:

```js
spritemap.icons // ['spiriit', 'vite']
spritemap.href('vite') // '/__spritemap__d016ad75#sprite-vite'
```

## The string forms

Two queries give you a plain string instead of the object. They mean the same as everywhere else in Vite.

```js
// The spritemap markup, the same document `injectSvgOnDev` inlines
import spritemapSource from 'virtual:spritemap?raw'
// The URL alone
import spritemapUrl from 'virtual:spritemap?url'
```

A route written by hand resolves to the same module as `?url`. You can use both in one project without loading anything twice.

::: warning `?raw` puts the sprite in your JavaScript
In a build, importing `?raw` writes the spritemap markup into your JavaScript chunk. The spritemap file is **still emitted** as well, so the sprite ships twice.

If inlining is what you want, set [`output`](/options/output) to `false`. `?raw` keeps working then: it is the only form that doesn't need an emitted file.
:::

## TypeScript

The plugin ships the types of this module. Reference them once, in `vite-env.d.ts` or in any `.d.ts` file of your project:

```ts
/// <reference types="@spiriit/vite-plugin-svg-spritemap/client" />
```

To type the icon names as well, add the [`types`](/options/#types) option:

```ts
import type { Icons } from './types/spritemap'
import spritemap from 'virtual:spritemap'

function icon(name: Icons): string {
  return spritemap.href(name)
}
```

## Plain JavaScript

Here is how to build a reference at runtime, from a name you only know then:

```js
import spritemap from 'virtual:spritemap'

const SVG_NS = 'http://www.w3.org/2000/svg'

function renderIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const use = document.createElementNS(SVG_NS, 'use')
  use.setAttribute('href', spritemap.href(name))
  svg.appendChild(use)
  return svg
}

// Every icon in the sprite, no list to maintain
spritemap.icons.forEach(name => document.body.appendChild(renderIcon(name)))
```

**Set the attribute, don't build a markup string.** An icon name usually comes from your own filenames, either as a literal or from `spritemap.icons`. But a name may one day come from data, such as a CMS field or a route parameter. A markup string is then open to injection, and `setAttribute` is not.

**Editing an icon doesn't reload the page.** The sprite is patched in place. The URL you already hold keeps working, whatever hash it carries, because the dev server answers all of them.

**Adding, removing or renaming an icon reloads the page.** Each of these changes `icons`, so the module is generated again with the new list.

You can wrap the same code in a component with any framework: Svelte, SvelteKit, Solid, Angular, [React](#react). For Vue and Nuxt, prefer the [dedicated components](/guide/vue). They give you a `<title>` slot and one import per icon.

## React

React only needs a small component:

```tsx
import type { SVGProps } from 'react'
import type { Icons } from './types/spritemap'
import spritemap from 'virtual:spritemap'

interface IconProps extends SVGProps<SVGSVGElement> {
  name: Icons
  title?: string
}

export function Icon({ name, title, ...props }: IconProps) {
  return (
    <svg role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} {...props}>
      {title && <title>{title}</title>}
      <use href={spritemap.href(name)} />
    </svg>
  )
}
```

```tsx
<>
  <Icon name="vite" width={24} height={24} />
  <Icon name="spiriit" title="Spiriit" width={24} height={24} />
</>
```

`Icons` comes from the [`types`](/options/#types) option. Without it, type `name` as a `string`.

There is no React loader like [`?use`](/guide/vue), and none is planned for now. This component already gets the right URL in dev and in build. The [React demo](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/react) uses it as it is.

## Choosing an instance

When you run [several instances](/guide/multiple-instances) of the plugin, an import always names exactly **one** of them, by its [`route.name`](/options/#route):

```js
import spritemap from 'virtual:spritemap'
import flags from 'virtual:spritemap/__flags'
```

`virtual:spritemap`, with nothing after it, is the instance named `spritemap`. That is the default name. It doesn't mean "whichever instance exists". If you add a second instance later, the imports you already wrote still point at the same sprite.

By default, `route.name` is the route URL without its leading slash. With the setup below, the two instances answer to `virtual:spritemap` and `virtual:spritemap/__flags`:

```ts
export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg'), // route.name: 'spritemap'
    VitePluginSvgSpritemap('./src/flags/*.svg', { route: '/__flags' }), // route.name: '__flags'
  ]
}
```

To choose the name yourself, pass `route` as an object:

```ts
VitePluginSvgSpritemap('./src/flags/*.svg', {
  route: { url: '/__flags', name: 'flags' }, // virtual:spritemap/flags
})
```

An import that names no instance fails when Vite resolves it. The error lists the instances that exist, so you never get the wrong sprite silently:

```
"virtual:spritemap/typo" names no configured spritemap. Available: "virtual:spritemap/spritemap", "virtual:spritemap/__flags".
```

::: tip Two instances can't share a name
An import finds its instance through `route.name`. When several instances have the same name, the plugin warns, and the first one answers for all of them.
:::

## Monorepo

Configure the plugin once, in the app. Another package of the workspace doesn't configure it, and doesn't need to. `virtual:spritemap` is resolved by the Vite build that is running, so an import in `packages/ui` gets the sprite of the app.

```
apps/site        → configures the plugin, imports @acme/ui
packages/ui      → imports 'virtual:spritemap', configures nothing
```

```ts
// apps/site/vite.config.ts
export default {
  plugins: [
    VitePluginSvgSpritemap('./src/icons/*.svg')
  ]
}
```

```js
// packages/ui/src/icon.js
import spritemap from 'virtual:spritemap'

export function icon(name) {
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use')
  use.setAttribute('href', spritemap.href(name))
  return use
}
```

Two things to check:

- **The glob of the app must match the icons the package needs.** The glob is resolved from the Vite root and can point outside the app. Point it at the icons of the package, next to your own if you have both.

  ```ts
  VitePluginSvgSpritemap([
    './src/icons/*.svg',
    './../../packages/ui/icons/*.svg',
  ])
  ```

- **Vite must process the source of the package.** That is the case when the app imports the package as source files. A package that is built and published beforehand is the next case.

## A package published on npm

A component library can import `virtual:spritemap` too. The application that installs the library then provides the sprite. This setup has more constraints than the others, so here are all of them.

**In the library.** Import the module as usual. In your build, mark it as external, so the published file still holds the import. If the module were bundled, the build would try to resolve a sprite that only exists in the application.

```ts
// the library's vite.config.ts
export default {
  build: {
    lib: {
      entry: './src/index.js',
      formats: ['es']
    },
    rollupOptions: {
      external: [/^virtual:spritemap/]
    },
  },
}
```

Add the plugin to your `peerDependencies`, and list in your README the icon names the library expects.

**In the application.** Install and configure the plugin, and add the icons of the library to the glob. A glob can point inside `node_modules`, which is how a library ships its own icons:

```ts
export default {
  plugins: [
    VitePluginSvgSpritemap([
      './src/icons/*.svg',
      './node_modules/@acme/ui/icons/*.svg',
    ]),
  ]
}
```

That's all. The plugin excludes these imports from Vite's dependency pre-bundling, so an import in a dependency resolves the same way as one in your own source.

::: warning The route name of the application has to match
A library that imports `virtual:spritemap` needs an instance named `spritemap`. If the application sets `route: '/__icons'`, its instance is named `__icons`, and the import of the library fails with `"virtual:spritemap" names no configured spritemap`.

To fix it, keep the [`route`](/options/#route) URL and give the instance the name the library expects:

```ts
VitePluginSvgSpritemap('./src/icons/*.svg', {
  route: { url: '/__icons', name: 'spritemap' },
})
```

If you publish a library, document the name it imports.
:::

## Server-side rendering

The module also resolves on the server, so Nuxt, SvelteKit and any other SSR setup can build references while rendering. In dev, the URL points at the middleware of the plugin, served by the same Vite server. In build, it points at the emitted file.

## Where the demos use it

- [Basic](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/basic): two instances, both string forms
- [Svelte](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/svelte) and [SvelteKit](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/sveltekit): the whole sprite enumerated through `icons` and `href`
- [React](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/react): the `Icon` component above, typed with the generated `Icons`
- [Vue](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/vue) and [Nuxt](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/nuxt): `href` next to the `?use` components
