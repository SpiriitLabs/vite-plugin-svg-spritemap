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
const { copyAsFormats } = useFormats()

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
      <UiSegmented v-model="settings.copy" stacked legend="Copy as" :options="copyOptions" />
      <UiSegmented v-model="settings.size" stacked legend="Card size" :options="SIZE_OPTIONS" />
      <FormatList />
    </div>
  </div>
</template>

<style lang="scss">
@use '../styles/mixins';

// A frame too narrow for either side of the button
@position-try --panel-settings-across {
  position-area: block-end span-all;
  margin: 4px 8px;
}

.panel-settings {
  display: flex;

  &__button {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: none;
    color: var(--text-muted);
    font: inherit;
    cursor: pointer;
    transition: background-color .15s, color .15s;

    &:hover,
    &:has(+ :popover-open) {
      background: var(--bg-active);
      color: var(--text);
    }
  }

  &__icon {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linecap: round;
  }

  &__popover {
    flex-direction: column;
    gap: 12px;
    // A fixed width the Copy as options wrap in, whichever are on
    width: min(320px, 100vw - 16px);
    max-height: calc(100vh - 16px);
    overflow-y: auto;
    padding: 10px 12px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-base);
    color: inherit;
    box-shadow: 0 8px 24px #0002;

    &:popover-open {
      display: flex;
    }
  }

  // Without anchor positioning, the popover keeps its default place in the middle of the frame
  @supports (position-area: block-end) {
    &__popover {
      inset: auto;
      margin: 4px 0;
      position-area: block-end span-inline-start;
      position-try-fallbacks: flip-inline, --panel-settings-across;
    }
  }

  @media (max-width: 640px) {
    &__text {
      @include mixins.visually-hidden;
    }
  }
}
</style>
