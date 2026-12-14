# Vue components

With Vue, you can import an icon of the spritemap as a component. Add the `?use` or the `?view` query to the import of an `.svg` file that the glob of the plugin matches.

- `?use` renders an `<svg>` holding a `<use>` reference to the icon
- `?view` renders an `<img>` pointing at the fragment of the icon, with its `width` and `height`

```vue
<script setup lang="ts">
import SpiriitUse from './icons/spiriit.svg?use'
import SpiriitView from './icons/spiriit.svg?view'
import ViteUse from './icons/vite.svg?use'
import ViteView from './icons/vite.svg?view'
</script>

<template>
  <SpiriitUse>
    <!-- The slot is rendered before the use tag, for a title for example -->
    <title>My superb logo</title>
  </SpiriitUse>
  <ViteUse />

  <SpiriitView />
  <ViteView />
</template>
```

This renders:

```html
<svg>
  <title>My superb logo</title>
  <use xlink:href="/__spritemap#sprite-spiriit"></use>
</svg>
<svg>
  <use xlink:href="/__spritemap#sprite-vite"></use>
</svg>
<img src="/__spritemap#sprite-spiriit-view" width="118" height="38">
<img src="/__spritemap#sprite-vite-view" width="31" height="32">
```

The attribute written on the `<use>` follows the [`output.hrefAttribute`](/options/output#output-hrefattribute) option. `?view` needs both [`output.use`](/options/output#output-use) and [`output.view`](/options/output#output-view) enabled, which they are by default.

::: tip Variables and these components
`?use` renders a `<use>` element, so you can theme [variables](/guide/variables) at runtime: set the custom property on the component.

`?view` renders an `<img>`, which is a separate document, so it always shows the defaults.
:::

See it at work in the [Vue demo](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/vue/src/App.vue).

## Referencing the route directly

The components above are the recommended way, but you can also write the reference by hand:

```vue
<template>
  <svg>
    <use xlink:href="/__spritemap#sprite-vite" />
  </svg>
</template>
```

This works without any setup. Vue's template compiler treats a URL in `use[href]` as an asset and turns it into an import, and the plugin resolves that import to the spritemap. You don't have to opt out with `transformAssetUrls`. It also works under a `base` and with server-side rendering, in Nuxt too.

This way, you get no typed icon name and no `<title>` slot. So prefer `?use`, unless you are porting existing markup.

When the icon name is only known at runtime, or when the component is shipped outside the app, import the URL instead of writing it. See [virtual:spritemap](/guide/virtual-spritemap).

## TypeScript

To type the `?use` and `?view` imports, reference the client types of the plugin in `vite-env.d.ts`:

```ts
/// <reference types="vite/client" />
/// <reference types="@spiriit/vite-plugin-svg-spritemap/client" />
```

### Type-safe icon props

The [`types`](/options/#types) option generates a TypeScript union of all your icon names. Use it to type the props of your own components.

```ts
// vite.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'
import vue from '@vitejs/plugin-vue'

export default {
  plugins: [
    vue(),
    VitePluginSvgSpritemap('./src/icons/*.svg', {
      types: 'src/types/spritemap.d.ts',
    }),
  ],
}
```

For example, here is a reusable `Icon` component. It loads the right `?use` component from a name:

```vue
<!-- src/components/Icon.vue -->
<script lang="ts" setup>
import type { Icons } from '../types/spritemap'
import { computed, defineAsyncComponent } from 'vue'

const props = defineProps<{
  name: Icons
}>()

const Icon = computed(() => {
  return defineAsyncComponent(() => import(`../icons/${props.name}.svg?use`))
})
</script>

<template>
  <component :is="Icon" :class="`icon icon-${name}`">
    <slot />
  </component>
</template>
```

The `name` prop now only accepts the names of the icons in your spritemap. TypeScript autocompletes them and catches an invalid one at compile time.

::: tip Keep the import path relative
Vite can only resolve a dynamic import when its path starts with `./` or `../` (or an alias) and ends with a file extension. So write the folder and the `.svg?use` ending as they are, and let only the name vary.
:::

## Nuxt 3/4

> [!NOTE]
> This plugin only works with Nuxt 3/4 and Vite as a bundler.

Add the plugin to the Vite plugins of your Nuxt config:

```ts
// nuxt.config.ts
import VitePluginSvgSpritemap from '@spiriit/vite-plugin-svg-spritemap'

export default defineNuxtConfig({
  vite: {
    plugins: [
      VitePluginSvgSpritemap('./assets/icons/*.svg'),
    ]
  }
})
```

See it at work in the [Nuxt demo](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/nuxt/app.vue).

### HMR support

The plugin injects its HMR script into the HTML entry of Vite. Nuxt doesn't go through that entry, so add the script yourself, in development only:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  $development: {
    app: {
      head: {
        script: [
          { src: '/_nuxt/@vite-plugin-svg-spritemap/client', type: 'module' },
        ],
      },
    },
  },
})
```

### TypeScript

Nuxt has no `vite-env.d.ts`, so reference the client types from any `.d.ts` file of your project to type the `?use` and `?view` imports:

```ts
/// <reference types="@spiriit/vite-plugin-svg-spritemap/client" />
```

### Improve Nuxt performance

Nuxt runs Vite twice, once for the client and once for the server, so the plugin runs twice too. With the [`viteEnvironmentApi`](https://nuxt.com/docs/4.x/guide/going-further/experimental-features#viteenvironmentapi) option, both share a single instance of the plugin. This Nuxt option has been available since Nuxt 4.2 and will be on by default in Nuxt 5.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  experimental: {
    viteEnvironmentApi: true,
  },
})
```

It also [removes the log pollution](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/issues/83) in the console.

> [!IMPORTANT]
> On some setups this option can cause issues with other plugins. Test your project with it to make sure everything works as expected.
