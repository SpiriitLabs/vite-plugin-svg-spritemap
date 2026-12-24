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
@use '../../styles/api' as *;

.ui-segmented {
  display: flex;
  min-inline-size: auto;
  padding: rem-calc(2);
  margin: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius);

  &__legend {
    float: left;
    align-self: center;
    padding-block: 0;
    padding-inline: rem-calc(4 6);
    color: var(--text-muted);
    white-space: nowrap;
  }

  // A narrow frame keeps the options only: the legend still names the group
  @include breakpoint(small down) {
    &:not(.ui-segmented--stacked) &__legend {
      @include visually-hidden;
    }
  }

  &--stacked {
    flex-wrap: wrap;
    row-gap: rem-calc(2);
    padding: 0;
    border: 0;
  }

  &--stacked &__legend {
    flex-basis: 100%;
    padding: rem-calc(0 0 4);
  }

  &__option {
    --ui-segmented-option-background: transparent;
    --ui-segmented-option-color: currentcolor;

    display: flex;
    align-items: center;
    min-width: rem-calc(24);
    min-height: rem-calc(22);
    padding: rem-calc(0 8);
    color: var(--ui-segmented-option-color);
    white-space: nowrap;
    cursor: pointer;
    background: var(--ui-segmented-option-background);
    border-radius: rem-calc(4);
    transition: background-color 0.15s, color 0.15s;

    @media (hover: hover) {
      &:hover {
        --ui-segmented-option-background: var(--bg-active);
      }
    }

    &:has(:checked) {
      --ui-segmented-option-background: var(--primary-soft);
      --ui-segmented-option-color: var(--primary);
    }

    &:has(:focus-visible) {
      outline: 2px solid var(--primary);
      outline-offset: -2px;
    }
  }

  // Hue per option, as plugin inspect colors client and ssr
  // stylelint-disable function-disallowed-list -- the hue is the option's own, which the script sets on it
  &__option--hue {
    --ui-segmented-option-color: light-dark(hsl(var(--hue) 100% 20% / 70%), hsl(var(--hue) 50% 60% / 70%));

    &:has(:checked) {
      --ui-segmented-option-background: light-dark(hsl(var(--hue) 100% 20% / 10%), hsl(var(--hue) 50% 60% / 15%));
      --ui-segmented-option-color: light-dark(hsl(var(--hue) 100% 20%), hsl(var(--hue) 50% 60%));
    }
  }
  // stylelint-enable function-disallowed-list

  &__option--compact {
    padding: rem-calc(0 5);
  }

  &__input {
    position: absolute;
    pointer-events: none;
    opacity: 0;
  }

  &__swatch {
    width: rem-calc(14);
    height: rem-calc(14);
    border: 1px solid var(--border-strong);
    border-radius: 50%;

    &--theme {
      background: linear-gradient(135deg, var(--preview-light) 50%, var(--preview-dark) 50%);
    }

    &--light {
      background: var(--preview-light);
    }

    &--dark {
      background: var(--preview-dark);
    }

    &--checker {
      background-color: var(--preview-light);
      background-image: conic-gradient(var(--preview-checker) 25%, transparent 0 50%, var(--preview-checker) 0 75%, transparent 0);
      background-size: rem-calc(8 8);
    }
  }
}
</style>
