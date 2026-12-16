import type { CopyFormat } from '../types'
import { createGlobalState } from '@vueuse/core'
import { computed, watch } from 'vue'
import { DEFAULT_ORDER, detailFormats, HIDDEN_FROM_COPY_AS } from '../utils/formats'
import { useSettings } from './settings'
import { useSpritemaps } from './spritemaps'

function toggled<T>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter(other => other !== item)
    : [...list, item]
}

export const useFormats = createGlobalState(() => {
  const { settings } = useSettings()
  const { spritemaps, loaded } = useSpritemaps()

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

  const copyAsFormats = computed(() => offered.value.filter(inCopyAs))

  const customized = computed(() => settings.value.formatOrder.length > 0
    || settings.value.hiddenDetails.length > 0
    || settings.value.hiddenCopyAs.length !== HIDDEN_FROM_COPY_AS.length
    || settings.value.hiddenCopyAs.some(format => !HIDDEN_FROM_COPY_AS.includes(format)))

  function inCopyAs(format: CopyFormat): boolean {
    return !settings.value.hiddenCopyAs.includes(format)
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

  /** Swaps a format with its neighbour among the offered ones */
  function move(format: CopyFormat, offset: -1 | 1): void {
    const next = [...offered.value]
    const from = next.indexOf(format)
    const to = from + offset
    if (from === -1 || to < 0 || to >= next.length)
      return
    next.splice(to, 0, ...next.splice(from, 1))
    settings.value.formatOrder = [
      ...new Set([
        ...next,
        ...order.value,
      ]),
    ]
  }

  function reset(): void {
    settings.value.formatOrder = []
    settings.value.hiddenCopyAs = [...HIDDEN_FROM_COPY_AS]
    settings.value.hiddenDetails = []
  }

  // Copy as follows the formats it still offers
  watch([loaded, copyAsFormats], () => {
    const [first] = copyAsFormats.value
    if (loaded.value && first && !copyAsFormats.value.includes(settings.value.copy))
      settings.value.copy = first
  })

  return {
    offered,
    copyAsFormats,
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
