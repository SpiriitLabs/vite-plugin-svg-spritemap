import type { VariableEntry } from '../types'
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'
import { createGlobalState } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { openInEditor } from '../utils/editor'
import { sortedVariables } from '../utils/formats'
import { useSpritemaps } from './spritemaps'
import { useToast } from './toast'

/** The id the cards point to with `aria-controls` */
export const DETAILS_ID = 'icon-details'

export const useSelection = createGlobalState(() => {
  const { spritemaps } = useSpritemaps()
  const { show } = useToast()

  /** The icon whose details are shown, and the values typed for its variables */
  const selected = ref<{ sprite: string, id: string }>()
  const overrides = ref<Record<string, string>>({})
  /** The button that opened the details, focused again once they close */
  const opener = shallowRef<HTMLElement>()

  const current = computed(() => {
    const spritemap = spritemaps.value.find(({ name }) => name === selected.value?.sprite)
    const icon = spritemap?.icons.find(({ id }) => id === selected.value?.id)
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
    return selected.value?.sprite === spritemap.name && selected.value.id === icon.id
  }

  function open(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon, button?: HTMLElement): void {
    selected.value = { sprite: spritemap.name, id: icon.id }
    overrides.value = {}
    opener.value = button
  }

  function close(): void {
    selected.value = undefined
    overrides.value = {}
  }

  function setOverride(name: string, value: string): void {
    if (value)
      overrides.value[name] = value
    else
      delete overrides.value[name]
  }

  function resetOverrides(): void {
    overrides.value = {}
  }

  async function edit(spritemap: DevtoolsSpritemap, icon: DevtoolsIcon): Promise<void> {
    if (await openInEditor(`${spritemap.root}/${icon.file}`))
      show(`Opening ${icon.file} in your editor`)
    else
      show('Could not open the editor', { failed: true })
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
  })

  return {
    selected,
    current,
    overrides,
    typedValues,
    opener,
    isSelected,
    open,
    close,
    setOverride,
    resetOverrides,
    edit,
  }
})
