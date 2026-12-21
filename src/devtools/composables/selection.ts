import type { VariableEntry } from '../types'
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'
import { createGlobalState } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { sortedVariables } from '../utils/formats'
import { useSpritemaps } from './spritemaps'

/** The id the cards point to with `aria-controls` */
export const DETAILS_ID = 'icon-details'

export const useSelection = createGlobalState(() => {
  const { spritemaps } = useSpritemaps()

  /** The icon whose details are shown, by its file: two icons of a spritemap can share an id */
  const selected = ref<{ sprite: string, file: string }>()
  const overrides = ref<Record<string, string>>({})
  /** The color typed for an icon that paints with `currentColor`, empty while it inherits one */
  const color = ref('')
  /** The button that opened the details, focused again once they close */
  const opener = shallowRef<HTMLElement>()

  const current = computed(() => {
    const spritemap = spritemaps.value.find(({ name }) => name === selected.value?.sprite)
    const icon = spritemap?.icons.find(({ file }) => file === selected.value?.file)
    return spritemap && icon
      ? { spritemap, icon }
      : undefined
  })

  /** The values typed, in the order the variables are listed */
  const typedValues = computed<VariableEntry[]>(() => current.value
    ? sortedVariables(current.value.icon)
        .filter(([name]) => name in overrides.value)
        .map(([name]) => [name, overrides.value[name]])
    : [])

  function isSelected(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon): boolean {
    return selected.value?.sprite === spritemap.name && selected.value.file === icon.file
  }

  function open(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, button?: HTMLElement): void {
    selected.value = { sprite: spritemap.name, file: icon.file }
    overrides.value = {}
    color.value = ''
    opener.value = button
  }

  function close(): void {
    selected.value = undefined
    overrides.value = {}
    color.value = ''
  }

  function setOverride(name: string, value: string): void {
    if (value)
      overrides.value[name] = value
    else
      delete overrides.value[name]
  }

  function setColor(value: string): void {
    color.value = value
  }

  function resetOverrides(): void {
    overrides.value = {}
    color.value = ''
  }

  // A live reload keeps the typed values, but not for an icon or a variable that is gone
  watch(spritemaps, () => {
    if (!selected.value)
      return
    if (!current.value) {
      close()
      return
    }
    const variables = current.value.icon.variables ?? {}
    for (const name of Object.keys(overrides.value)) {
      if (!(name in variables))
        delete overrides.value[name]
    }
    if (!current.value.icon.currentColor)
      color.value = ''
  })

  return {
    selected,
    current,
    overrides,
    color,
    typedValues,
    opener,
    isSelected,
    open,
    close,
    setOverride,
    setColor,
    resetOverrides,
  }
})
