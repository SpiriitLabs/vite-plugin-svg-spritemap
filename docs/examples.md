# Examples

If you have any problem configuring the plugin. You can check the demo folder of the project:

- [Basic](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/basic) ViteJS example
  - [CSS](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/css/)
  - [SCSS](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/scss)
  - [Less](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/less/)
  - [Stylus](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/_fixtures/stylus/)

- [Nuxt](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/nuxt) framework with VueJS components usage
- [React](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/react) with an `Icon` component over `virtual:spritemap`
- [Server](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/server) using NitroJS with backend integration example
- [Svelte](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/svelte)
- [SvelteKit](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/sveltekit)
- [Vue](https://github.com/SpiriitLabs/vite-plugin-svg-spritemap/tree/main/demo/vue) with components usage

Every demo except the server one reaches the sprite through [`virtual:spritemap`](/guide/virtual-spritemap), next to its hardcoded route references so the two are easy to compare: the basic one runs two instances and shows both string forms, the Svelte and SvelteKit ones enumerate the whole sprite from `icons`, and the React one wraps it in a typed `Icon` component.
