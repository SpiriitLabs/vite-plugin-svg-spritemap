<script setup lang="ts" generic="T extends string">
import type { SegmentedOption } from '../../types'
import { useId } from 'vue'

const props = defineProps<{
  legend: string
  options: SegmentedOption<T>[]
  /** Puts the legend above the options, and keeps it on a narrow frame */
  stacked?: boolean
}>()

const model = defineModel<T>({ required: true })

const name = useId()
</script>

<template>
  <fieldset class="ui-segmented" :class="{ 'ui-segmented--stacked': props.stacked }">
    <legend class="ui-segmented__legend">
      {{ props.legend }}
    </legend>
    <label
      v-for="option in props.options"
      :key="option.value"
      class="ui-segmented__option"
      :class="{
        'ui-segmented__option--hue': option.hue != null,
        'ui-segmented__option--compact': option.swatch,
      }"
      :style="option.hue != null ? { '--hue': option.hue } : undefined"
      :title="option.swatch ? option.label : undefined"
    >
      <input v-model="model" class="ui-segmented__input" type="radio" :name :value="option.value">
      <span v-if="option.swatch" class="ui-segmented__swatch" :class="`ui-segmented__swatch--${option.swatch}`" />
      <span :class="{ 'visually-hidden': option.swatch }">{{ option.label }}</span>
    </label>
  </fieldset>
</template>

<style lang="scss">
@use '../../styles/mixins';

.ui-segmented {
  display: flex;
  margin: 0;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  min-inline-size: auto;

  &__legend {
    float: left;
    align-self: center;
    padding: 0 6px 0 4px;
    color: var(--text-muted);
    white-space: nowrap;
  }

  // A narrow frame keeps the options only: the legend still names the group
  @media (max-width: 640px) {
    &:not(.ui-segmented--stacked) &__legend {
      @include mixins.visually-hidden;
    }
  }

  &--stacked {
    flex-wrap: wrap;
    row-gap: 2px;
    padding: 0;
    border: 0;
  }

  &--stacked &__legend {
    flex-basis: 100%;
    padding: 0 0 4px;
  }

  &__option {
    display: flex;
    align-items: center;
    min-height: 22px;
    min-width: 24px;
    padding: 0 8px;
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color .15s, color .15s;

    &:hover {
      background: var(--bg-active);
    }

    &:has(:checked) {
      background: var(--primary-soft);
      color: var(--primary);
    }

    &:has(:focus-visible) {
      outline: 2px solid var(--primary);
      outline-offset: -2px;
    }
  }

  // Hue per option, as plugin inspect colors client and ssr
  &__option--hue {
    color: light-dark(hsl(var(--hue) 100% 20% / .7), hsl(var(--hue) 50% 60% / .7));

    &:has(:checked) {
      background: light-dark(hsl(var(--hue) 100% 20% / .1), hsl(var(--hue) 50% 60% / .15));
      color: light-dark(hsl(var(--hue) 100% 20%), hsl(var(--hue) 50% 60%));
    }
  }

  &__option--compact {
    padding: 0 5px;
  }

  &__input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  &__swatch {
    width: 14px;
    height: 14px;
    border: 1px solid #8885;
    border-radius: 50%;

    &--theme {
      background: linear-gradient(135deg, #fff 50%, #111 50%);
    }

    &--light {
      background: #fff;
    }

    &--dark {
      background: #111;
    }

    &--checker {
      background-color: #fff;
      background-image: conic-gradient(#ddd 25%, transparent 0 50%, #ddd 0 75%, transparent 0);
      background-size: 8px 8px;
    }
  }
}
</style>
