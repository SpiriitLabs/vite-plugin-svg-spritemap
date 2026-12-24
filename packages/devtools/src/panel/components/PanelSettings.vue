<script setup lang="ts">
import type { CardSize, CopyFormat, SegmentedOption } from '../types'
import { computed, useId } from 'vue'
import { useFormats } from '../composables/formats'
import { useSettings } from '../composables/settings'
import { FORMATS } from '../utils/formats'
import FormatList from './FormatList.vue'
import UiSegmented from './ui/UiSegmented.vue'

const HUES: Record<CopyFormat, number> = {
  name: 140,
  symbol: 270,
  use: 30,
  img: 200,
  css: 330,
  mixin: 0,
  component: 160,
  import: 240,
  importView: 90,
}

const SIZE_OPTIONS: SegmentedOption<CardSize>[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
  { value: 'l', label: 'Large' },
]

const { settings } = useSettings()
const { copyAsFormats, copyAs } = useFormats()

const id = useId()

const copyOptions = computed<SegmentedOption<CopyFormat>[]>(() => copyAsFormats.value.map(format => ({
  value: format,
  label: FORMATS[format],
  hue: HUES[format],
})))
</script>

<template>
  <div class="panel-settings">
    <button class="panel-settings__button" type="button" :popovertarget="id" title="Settings">
      <svg class="panel-settings__icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h9m4 0h3M4 17h3m4 0h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </svg>
      <span class="panel-settings__text">Settings</span>
    </button>

    <div :id class="panel-settings__popover" popover>
      <UiSegmented v-model="copyAs" stacked legend="Copy as" :options="copyOptions" />
      <UiSegmented v-model="settings.size" stacked legend="Card size" :options="SIZE_OPTIONS" />
      <FormatList />
    </div>
  </div>
</template>

<style lang="scss">
@use '../styles/api' as *;

// A frame too narrow for either side of the button
@position-try --panel-settings-across {
  margin: rem-calc(4 8);
  position-area: block-end span-all;
}

.panel-settings {
  display: flex;

  &__button {
    --panel-settings-button-background: transparent;
    --panel-settings-button-color: var(--text-muted);

    display: flex;
    gap: rem-calc(4);
    align-items: center;
    min-height: rem-calc(28);
    padding: rem-calc(0 8);
    font: inherit;
    color: var(--panel-settings-button-color);
    cursor: pointer;
    background: var(--panel-settings-button-background);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    transition: background-color 0.15s, color 0.15s;

    @media (hover: hover) {
      &:hover {
        --panel-settings-button-background: var(--bg-active);
        --panel-settings-button-color: var(--text);
      }
    }

    &:has(+ :popover-open) {
      --panel-settings-button-background: var(--bg-active);
      --panel-settings-button-color: var(--text);
    }
  }

  &__icon {
    width: rem-calc(14);
    height: rem-calc(14);
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.75;
    stroke-linecap: round;
  }

  &__popover {
    flex-direction: column;
    gap: rem-calc(12);

    // A fixed width the Copy as options wrap in, whichever are on
    width: min(#{rem-calc(320)}, 100vw - #{rem-calc(16)});
    max-height: calc(100vh - #{rem-calc(16)});
    padding: rem-calc(10 12 12);
    overflow-y: auto;
    color: inherit;
    background: var(--bg-base);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-smooth);

    &:popover-open {
      display: flex;
    }
  }

  // Without anchor positioning, the popover keeps its default place in the middle of the frame
  @supports (position-area: block-end) {
    &__popover {
      inset: auto;
      margin: rem-calc(4 0);
      position-area: block-end span-inline-start;
      position-try-fallbacks: flip-inline, --panel-settings-across;
    }
  }

  @include breakpoint(small down) {
    &__text {
      @include visually-hidden;
    }
  }
}
</style>
