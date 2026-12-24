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
@use '../styles/api' as *;

.icon-preview {
  --icon-preview-background: var(--bg-secondary);
  --icon-preview-color: var(--text);

  position: relative;
  display: grid;
  place-items: center;
  height: var(--icon-preview-size, #{rem-calc(72)});
  padding: rem-calc(14);
  color: var(--icon-preview-color);
  background: var(--icon-preview-background);

  &__svg {
    --icon-preview-svg-limit: var(--icon-preview-limit, calc(var(--icon-preview-size, #{rem-calc(72)}) - #{rem-calc(28)}));

    width: 100%;
    max-width: var(--icon-preview-svg-limit);
    height: 100%;
    max-height: var(--icon-preview-svg-limit);
    overflow: visible;
  }

  &--light {
    --icon-preview-background: var(--preview-light);
    --icon-preview-color: var(--preview-light-text);
  }

  &--dark {
    --icon-preview-background: var(--preview-dark);
    --icon-preview-color: var(--preview-dark-text);
  }

  &--checker {
    --icon-preview-background: var(--preview-light);
    --icon-preview-color: var(--preview-light-text);

    background-image: conic-gradient(var(--preview-checker) 25%, transparent 0 50%, var(--preview-checker) 0 75%, transparent 0);
    background-size: rem-calc(8 8);
  }

  &--large {
    --icon-preview-limit: none;

    // A definite track, or the svg sizes itself from its width and overflows
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    height: clamp(#{rem-calc(88)}, 22vh, #{rem-calc(140)});
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
}
</style>
