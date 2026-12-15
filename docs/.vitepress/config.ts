import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vitepress'

const hostname = 'https://spiriitlabs.github.io'
const base = '/vite-plugin-svg-spritemap/'

// GitHub Pages has no server-side redirects: a moved page leaves an html stub at its old path
const redirects: Record<string, string> = {
  'guide/multiple-instance': 'guide/multiple-instances',
}

function redirectPage(to: string): string {
  const url = `${base}${to}.html`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Redirecting…</title>
<link rel="canonical" href="${hostname}${url}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${url}">
<script>location.replace(${JSON.stringify(url)} + location.search + location.hash)</script>
</head>
<body>
<p>This page has moved to <a href="${url}">${url}</a>.</p>
</body>
</html>
`
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: 'vite-plugin-svg-spritemap',
  description: 'A Vite plugin that packs your SVG files into a single spritemap, usable from markup, styles and JavaScript',
  base,
  head: [
    [
      'link',
      { rel: 'icon', type: 'image/svg+xml', href: `${base}logo.svg` },
    ],
    [
      'meta',
      { property: 'og:type', content: 'website' },
    ],
    [
      'meta',
      { property: 'og:site_name', content: 'vite-plugin-svg-spritemap' },
    ],
    [
      'meta',
      { property: 'og:image', content: `${hostname}${base}og-image.png` },
    ],
    [
      'meta',
      { property: 'og:image:width', content: '2560' },
    ],
    [
      'meta',
      { property: 'og:image:height', content: '1280' },
    ],
    [
      'meta',
      { property: 'og:image:alt', content: 'vite-plugin-svg-spritemap: one SVG spritemap from all your icons, built by Vite' },
    ],
    [
      'meta',
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  ],
  transformHead({ page, title, description }) {
    const path = page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')
    return [
      [
        'link',
        { rel: 'canonical', href: `${hostname}${base}${path}` },
      ],
      [
        'meta',
        { property: 'og:url', content: `${hostname}${base}${path}` },
      ],
      [
        'meta',
        { property: 'og:title', content: title },
      ],
      [
        'meta',
        { property: 'og:description', content: description },
      ],
    ]
  },
  sitemap: {
    hostname,
  },
  async buildEnd({ outDir }) {
    for (const [from, to] of Object.entries(redirects)) {
      const file = join(outDir, `${from}.html`)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, redirectPage(to))
    }
  },
  themeConfig: {
    // https://vitepress.dev/reference/default-theme-config
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/', activeMatch: '^/guide/' },
      { text: 'Options', link: '/options', activeMatch: '^/options' },
      { text: 'Examples', link: '/examples', activeMatch: '^/examples' },
    ],

    sidebar: {
      '/guide': [
        {
          text: 'Guide',
          items: [
            { text: 'Getting started', link: '/guide/' },
            { text: 'Styles', link: '/guide/styles' },
            { text: 'Variables', link: '/guide/variables' },
            { text: 'Deployment', link: '/guide/deployment' },
          ],
        },
        {
          text: 'Advanced',
          items: [
            { text: 'JavaScript API', link: '/guide/virtual-spritemap' },
            { text: 'Variables in depth', link: '/guide/variables-in-depth' },
            { text: 'Styles inside an icon', link: '/guide/styles-inside-an-icon' },
            { text: 'Backend integration', link: '/guide/backend-integration' },
            { text: 'Vue/Nuxt', link: '/guide/vue' },
            { text: 'Customize styles output', link: '/guide/customize-styles-output' },
            { text: 'Multiple instances', link: '/guide/multiple-instances' },
            { text: 'Vite DevTools', link: '/guide/devtools' },
          ],
        },
      ],
      '/options': [
        {
          text: 'Options',
          items: [
            { text: 'General options', link: '/options/' },
            { text: 'Output options', link: '/options/output' },
            { text: 'Styles options', link: '/options/styles' },
          ],
        },
      ],
    },
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Made by <a href="https://github.com/SpiriitLabs">Spiriit</a>',
    },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/SpiriitLabs/vite-plugin-svg-spritemap' },
    ],
    search: {
      provider: 'local',
    },
  },
  vite: {
    clearScreen: false,
  },
})
