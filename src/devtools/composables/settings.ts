import type { Settings } from '../types'
import { createGlobalState, useLocalStorage } from '@vueuse/core'

export const useSettings = createGlobalState(() => {
  const settings = useLocalStorage<Settings>('vite-plugin-svg-spritemap:devtools', {
    copy: 'name',
    bg: 'theme',
    size: 'm',
    collapsed: [],
  }, { mergeDefaults: true })

  function toggleCollapsed(name: string): void {
    settings.value.collapsed = settings.value.collapsed.includes(name)
      ? settings.value.collapsed.filter(collapsed => collapsed !== name)
      : [...settings.value.collapsed, name]
  }

  return { settings, toggleCollapsed }
})
