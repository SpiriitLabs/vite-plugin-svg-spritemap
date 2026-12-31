---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: '<span class="hero-prefix">vite-plugin-</span><span class="hero-main">svg-spritemap</span>'
  tagline: One SVG spritemap from all your icons, built by Vite.
  image:
    src: /logo.svg
    alt: vite-plugin-svg-spritemap logo
  actions:
    - theme: brand
      text: Getting started
      link: /guide/
    - theme: alt
      text: Options
      link: /options

features:
  - title: Pack your SVG files in one spritemap file
    details: Combines all SVGs into one file for better performance.
    link: /guide/
    linkText: Getting started
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
  - title: Flexible SVG usage in tags and styles
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/></svg>'
    details: Use your SVGs in &lt;svg> or &lt;img> tags, or directly in CSS/SCSS/Stylus/Less as backgrounds and masks.
    link: /guide/styles
    linkText: Styles guide
  - title: Import icons as Vue components
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5 15 5.5 12 8.5 9 5.5Z"/><path d="M12 15.5 15 18.5 12 21.5 9 18.5Z"/><path d="M5.5 9 8.5 12 5.5 15 2.5 12Z"/><path d="M18.5 9 21.5 12 18.5 15 15.5 12Z"/></svg>'
    details: Add ?use or ?view to an SVG import and render the icon as a component, in Vue and Nuxt.
    link: /guide/vue
    linkText: Vue/Nuxt guide
  - title: Reach the sprite from JavaScript
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/></svg>'
    details: Import virtual:spritemap to get the URL and the icon list as values, in your app, a workspace package or a library.
    link: /guide/virtual-spritemap
    linkText: JavaScript API
  - title: Theme an icon per usage with variables
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/></svg>'
    details: Mark any value with var() and override it from the mixin at each call site, or theme it live with CSS custom properties.
    link: /guide/variables
    linkText: Variables guide
  - title: Typed icon names
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>'
    details: Generate a TypeScript union of your icon names, kept up to date as icons come and go.
    link: /options/#types
    linkText: types option
  - title: Browse your icons in Vite DevTools
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
    details: Search, preview and copy every icon from a DevTools panel, updated live as your files change.
    link: /guide/devtools
    linkText: Vite DevTools guide
  - title: Optional SVGO or OXVG Optimization
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="m14 10 7-7"/><path d="m3 21 7-7"/></svg>'
    details: Optimize your SVGs with SVGO or OXVG for better performance and smaller file sizes.
    link: /options/#svgo
    linkText: Optimizer options
  - title: Works with your setup
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>'
    details: Sub-path deploys, server-side rendering, backend templates, monorepos and several spritemaps side by side.
    link: /guide/deployment
    linkText: Deployment guide

---
