<script setup lang="ts">
import type { PreviewBackground } from '../types'
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  href: string
  viewBox: string
  background?: PreviewBackground
  large?: boolean
  /** Values set as custom properties on the svg, which the `<use>` inherits */
  variables?: Record<string, string>
  /** What `currentColor` is inside the icon, the text color of the preview unless given */
  color?: string
}>(), {
  background: 'theme',
  large: false,
  variables: () => ({}),
  color: '',
})

const style = computed(() => ({
  ...Object.fromEntries(Object.entries(props.variables).map(([name, value]) => [`--${name}`, value])),
  ...(props.color && { color: props.color }),
}))
</script>

<template>
  <span
    class="icon-preview"
    :class="[
      props.background !== 'theme' && `icon-preview--${props.background}`,
      { 'icon-preview--large': props.large },
    ]"
    aria-hidden="true"
  >
    <svg class="icon-preview__svg" :viewBox="props.viewBox" :style>
      <use :href="props.href" />
    </svg>
  </span>
</template>

<style lang="scss">
.icon-preview {
  position: relative;
  display: grid;
  place-items: center;
  height: var(--icon-preview-size, 72px);
  padding: 14px;
  background: var(--bg-secondary);
  color: var(--text);

  &__svg {
    width: 100%;
    height: 100%;
    max-width: var(--icon-preview-limit, calc(var(--icon-preview-size, 72px) - 28px));
    max-height: var(--icon-preview-limit, calc(var(--icon-preview-size, 72px) - 28px));
    overflow: visible;
  }

  &--light {
    background: #fff;
    color: #262626;
  }

  &--dark {
    background: #111;
    color: #e5e5e5;
  }

  &--checker {
    background-color: #fff;
    background-image: conic-gradient(#ddd 25%, transparent 0 50%, #ddd 0 75%, transparent 0);
    background-size: 8px 8px;
    color: #262626;
  }

  &--large {
    --icon-preview-limit: none;

    // A definite track, or the svg sizes itself from its width and overflows
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    height: clamp(88px, 22vh, 140px);
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
}
</style>
