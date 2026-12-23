import type { Settings } from '../types'
import type { DevtoolsSpritemap } from '@/helpers/devtools'
import { createGlobalState, useLocalStorage } from '@vueuse/core'
import { HIDDEN_FROM_COPY_AS } from '../utils/formats'

/** With the root: every project served on the same port shares the storage, and most have the same routes */
function collapsedKey({ root, id }: DevtoolsSpritemap): string {
  return `${root} ${id}`
}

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

  function isCollapsed(spritemap: DevtoolsSpritemap): boolean {
    return settings.value.collapsed.includes(collapsedKey(spritemap))
  }

  function toggleCollapsed(spritemap: DevtoolsSpritemap): void {
    const key = collapsedKey(spritemap)
    settings.value.collapsed = isCollapsed(spritemap)
      ? settings.value.collapsed.filter(collapsed => collapsed !== key)
      : [...settings.value.collapsed, key]
  }

  return { settings, isCollapsed, toggleCollapsed }
})
