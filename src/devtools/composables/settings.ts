import type { Settings } from '../types'
import { createGlobalState, useLocalStorage } from '@vueuse/core'
import { HIDDEN_FROM_COPY_AS } from '../utils/formats'

export const useSettings = createGlobalState(() => {
  const settings = useLocalStorage<Settings>('vite-plugin-svg-spritemap:devtools', {
    copy: 'name',
    bg: 'theme',
    size: 'm',
    formatOrder: [],
    hiddenCopyAs: [...HIDDEN_FROM_COPY_AS],
    hiddenDetails: [],
    collapsed: [],
  }, { mergeDefaults: true })

  function toggleCollapsed(name: string): void {
    settings.value.collapsed = settings.value.collapsed.includes(name)
      ? settings.value.collapsed.filter(collapsed => collapsed !== name)
      : [...settings.value.collapsed, name]
  }

  return { settings, toggleCollapsed }
})
