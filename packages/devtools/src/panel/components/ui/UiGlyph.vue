<script setup lang="ts">
import type { GlyphName } from '../../types'

const props = defineProps<{
  name: GlyphName
}>()

const PATHS: Record<GlyphName, string> = {
  copy: 'M9 9h10v10H9zM5 15V5h10',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'm6 6 12 12M18 6 6 18',
  chevron: 'm9 6 6 6-6 6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
}
</script>

<template>
  <svg class="ui-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path :d="PATHS[props.name]" />
  </svg>
</template>

<style lang="scss">
@use '../../styles/api' as *;

.ui-glyph {
  flex: none;
  width: var(--ui-glyph-size, #{rem-calc(12)});
  height: var(--ui-glyph-size, #{rem-calc(12)});
  fill: none;
  stroke: currentcolor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
