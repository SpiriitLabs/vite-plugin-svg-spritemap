---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "vite-plugin-svg-spritemap"
  tagline: A Vite plugin that packs your SVG files into a single spritemap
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
    icon: 📦
  - title: Flexible SVG usage in tags and styles
    icon: ✨
    details: Use your SVGs in &lt;svg> or &lt;img> tags, or directly in CSS/SCSS/Stylus/Less as backgrounds and masks.
  - title: Import icons as Vue components
    icon: 🍕
    details: Add ?use or ?view to an SVG import and render the icon as a component, in Vue and Nuxt.
  - title: Reach the sprite from JavaScript
    icon: 🔗
    details: Import virtual:spritemap to get the URL and the icon list as values, in your app, a workspace package or a library.
  - title: Theme an icon per usage with variables
    icon: 🎨
    details: Mark any value with var() and override it from the mixin at each call site, or theme it live with CSS custom properties.
  - title: Typed icon names
    icon: 🛡️
    details: Generate a TypeScript union of your icon names, kept up to date as icons come and go.
  - title: Hot Module Replacement (HMR) Support
    icon: 🔥
    details: Real-time updates with HMR for faster development.
  - title: Optional SVGO or OXVG Optimization
    icon: ⚙️
    details: Optimize your SVGs with SVGO or OXVG for better performance and smaller file sizes.

---
