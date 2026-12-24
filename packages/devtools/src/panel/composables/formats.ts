import type { CopyFormat } from '../types'
import { createGlobalState } from '@vueuse/core'
import { computed } from 'vue'
import { DEFAULT_ORDER, detailFormats, HIDDEN_FROM_COPY_AS } from '../utils/formats'
import { toggled } from '../utils/lists'
import { useSettings } from './settings'
import { useSpritemaps } from './spritemaps'

export const useFormats = createGlobalState(() => {
  const { settings } = useSettings()
  const { spritemaps } = useSpritemaps()

  /** Every format, a stored one that no longer exists left out */
  const order = computed(() => [
    ...new Set([
      ...settings.value.formatOrder.filter(format => DEFAULT_ORDER.includes(format)),
      ...DEFAULT_ORDER,
    ]),
  ])

  /** The formats some spritemap of the project offers, in the chosen order */
  const offered = computed(() => order.value.filter(format =>
    spritemaps.value.some(spritemap => detailFormats(spritemap).includes(format))))

  const chosenForCopyAs = computed(() => offered.value.filter(format => !settings.value.hiddenCopyAs.includes(format)))

  /** Never empty: the project may no longer offer any of the formats left, without Vue for one */
  const copyAsFormats = computed(() => chosenForCopyAs.value.length > 0
    ? chosenForCopyAs.value
    : offered.value.slice(0, 1))

  /** The format chosen, or the first one while the project doesn't offer it: the choice itself stays */
  const copyAs = computed({
    get: () => copyAsFormats.value.includes(settings.value.copy)
      ? settings.value.copy
      : copyAsFormats.value[0] ?? settings.value.copy,
    set: (format) => {
      settings.value.copy = format
    },
  })

  const customized = computed(() => settings.value.formatOrder.length > 0
    || settings.value.hiddenDetails.length > 0
    || settings.value.hiddenCopyAs.length !== HIDDEN_FROM_COPY_AS.length
    || settings.value.hiddenCopyAs.some(format => !HIDDEN_FROM_COPY_AS.includes(format)))

  function inCopyAs(format: CopyFormat): boolean {
    return copyAsFormats.value.includes(format)
  }

  function inDetails(format: CopyFormat): boolean {
    return !settings.value.hiddenDetails.includes(format)
  }

  /** Keeps a format the copy button of a card can use */
  function canHideFromCopyAs(format: CopyFormat): boolean {
    return !inCopyAs(format) || copyAsFormats.value.length > 1
  }

  /** The formats given, in the chosen order, the ones hidden from the details left out */
  function shownInDetails(formats: CopyFormat[]): CopyFormat[] {
    return order.value.filter(format => formats.includes(format) && inDetails(format))
  }

  function toggleCopyAs(format: CopyFormat): void {
    if (canHideFromCopyAs(format))
      settings.value.hiddenCopyAs = toggled(settings.value.hiddenCopyAs, format)
  }

  function toggleDetails(format: CopyFormat): void {
    settings.value.hiddenDetails = toggled(settings.value.hiddenDetails, format)
  }

  /** Swaps a format with its neighbour among the offered ones: the others keep their place */
  function move(format: CopyFormat, offset: -1 | 1): void {
    const neighbour = offered.value[offered.value.indexOf(format) + offset]
    if (!neighbour)
      return
    const next = [...order.value]
    next[order.value.indexOf(format)] = neighbour
    next[order.value.indexOf(neighbour)] = format
    settings.value.formatOrder = next
  }

  function reset(): void {
    settings.value.formatOrder = []
    settings.value.hiddenCopyAs = [...HIDDEN_FROM_COPY_AS]
    settings.value.hiddenDetails = []
  }

  return {
    offered,
    copyAsFormats,
    copyAs,
    customized,
    inCopyAs,
    inDetails,
    canHideFromCopyAs,
    shownInDetails,
    toggleCopyAs,
    toggleDetails,
    move,
    reset,
  }
})
