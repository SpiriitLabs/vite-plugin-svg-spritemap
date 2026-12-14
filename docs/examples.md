# Examples

The [demo folder](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo) of the repository holds a working project for each setup. Compare one with your own if you have trouble configuring the plugin:

- [Basic](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/basic) Vite example, with the styles in each language:
  - [CSS](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/css/)
  - [SCSS](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/scss)
  - [Less](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/less/)
  - [Stylus](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/stylus/)

- [Nuxt](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/nuxt) with the Vue components and a typed `Icon` component
- [React](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/react) with an `Icon` component over `virtual:spritemap`
- [Server](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/server) with a [backend integration](/guide/backend-integration), the pages being rendered by Nitro
- [Svelte](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/svelte)
- [SvelteKit](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/sveltekit)
- [Vue](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/vue) with the [Vue components](/guide/vue)

Every demo except the server one also reaches the sprite through [`virtual:spritemap`](/guide/virtual-spritemap), next to its hardcoded route references, so the two are easy to compare:

- The basic demo runs two instances and shows both string forms.
- The Svelte and SvelteKit demos list the whole sprite from `icons`.
- The React demo wraps it in a typed `Icon` component.
