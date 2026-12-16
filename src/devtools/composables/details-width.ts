import type { MaybeComputedElementRef } from '@vueuse/core'
import { useElementSize, useWindowSize } from '@vueuse/core'
import { computed } from 'vue'
import { useSettings } from './settings'

const MIN_WIDTH = 240

export function useDetailsWidth(details: MaybeComputedElementRef) {
  const { settings } = useSettings()
  const { width: frameWidth } = useWindowSize()
  const { width: rendered } = useElementSize(details, undefined, { box: 'border-box' })

  /** Leaves the grid at least 40% of the frame */
  const max = computed(() => Math.max(MIN_WIDTH, Math.round(frameWidth.value * 0.6)))

  /** No width keeps the default one, which follows the frame */
  const width = computed(() => settings.value.detailsWidth == null
    ? undefined
    : Math.min(Math.max(settings.value.detailsWidth, MIN_WIDTH), max.value))

  const current = computed(() => Math.round(rendered.value))

  function resize(next: number): void {
    settings.value.detailsWidth = Math.round(Math.min(Math.max(next, MIN_WIDTH), max.value))
  }

  function reset(): void {
    settings.value.detailsWidth = undefined
  }

  return {
    min: MIN_WIDTH,
    max,
    width,
    current,
    resize,
    reset,
  }
}
