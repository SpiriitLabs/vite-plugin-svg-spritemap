import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
// https://vitepress.dev/guide/custom-theme
import { h } from 'vue'
import { useCodeGroupSync } from './codeGroupSync'
import NotFound from './NotFound.vue'
import '@fontsource-variable/google-sans-flex'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout: () => {
    return h(DefaultTheme.Layout, null, {
      // https://vitepress.dev/guide/extending-default-theme#layout-slots
      'not-found': () => h(NotFound),
    })
  },
  setup() {
    useCodeGroupSync()
  },
} satisfies Theme
