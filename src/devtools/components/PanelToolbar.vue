<script setup lang="ts">
import type { CardSize, PreviewBackground, QuickFormat, SegmentedOption } from '../types'
import { computed, useTemplateRef } from 'vue'
import { useSettings } from '../composables/settings'
import { needsView } from '../utils/formats'
import PanelLogo from './PanelLogo.vue'
import UiSegmented from './ui/UiSegmented.vue'

const props = defineProps<{
  summary: string
  /** Whether some spritemap has views, which the fragment formats need */
  viewFormats: boolean
}>()

const emit = defineEmits<{
  /** The down arrow leaves the search field for the icons */
  leave: []
}>()

const query = defineModel<string>('query', { default: '' })

const COPY_OPTIONS: SegmentedOption<QuickFormat>[] = [
  { value: 'name', label: 'Name', hue: 140 },
  { value: 'use', label: '<use>', hue: 30 },
  { value: 'symbol', label: 'Symbol id', hue: 270 },
  { value: 'img', label: '<img>', hue: 200 },
  { value: 'css', label: 'CSS', hue: 330 },
]

const BACKGROUND_OPTIONS: SegmentedOption<PreviewBackground>[] = [
  { value: 'theme', label: 'Theme', swatch: 'theme' },
  { value: 'light', label: 'Light', swatch: 'light' },
  { value: 'dark', label: 'Dark', swatch: 'dark' },
  { value: 'checker', label: 'Checkerboard', swatch: 'checker' },
]

const SIZE_OPTIONS: SegmentedOption<CardSize>[] = [
  { value: 's', label: 'Small', short: 'S' },
  { value: 'm', label: 'Medium', short: 'M' },
  { value: 'l', label: 'Large', short: 'L' },
]

const { settings } = useSettings()

const search = useTemplateRef('search')

const copyOptions = computed(() => COPY_OPTIONS.filter(option => props.viewFormats || !needsView(option.value)))

function clear(event: KeyboardEvent): void {
  if (query.value === '')
    return
  query.value = ''
  // Escape has done its job here: the details stay open
  event.stopPropagation()
}

defineExpose({
  focusSearch: () => search.value?.focus(),
})
</script>

<template>
  <header class="panel-toolbar">
    <div class="panel-toolbar__title">
      <PanelLogo class="panel-toolbar__logo" />
      <h1 class="panel-toolbar__heading">
        SVG Spritemap
      </h1>
      <span class="panel-toolbar__summary">{{ props.summary }}</span>
    </div>

    <label class="panel-toolbar__search">
      <span class="visually-hidden">Search icons</span>
      <svg class="panel-toolbar__search-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      <input
        ref="search"
        v-model="query"
        class="panel-toolbar__search-input"
        type="search"
        placeholder="Search icons…"
        autocomplete="off"
        spellcheck="false"
        @keydown.down.exact.prevent="emit('leave')"
        @keydown.esc.exact="clear"
      >
      <kbd class="panel-toolbar__search-key" aria-hidden="true">/</kbd>
    </label>

    <div class="panel-toolbar__settings">
      <UiSegmented v-model="settings.copy" class="panel-toolbar__setting" legend="Copy as" :options="copyOptions" />
      <UiSegmented v-model="settings.bg" class="panel-toolbar__setting" legend="Background" :options="BACKGROUND_OPTIONS" />
      <UiSegmented v-model="settings.size" class="panel-toolbar__setting" legend="Size" :options="SIZE_OPTIONS" />
    </div>

    <a
      class="panel-toolbar__docs"
      href="https://spiriitlabs.github.io/vite-plugin-svg-spritemap/"
      target="_blank"
      rel="noopener"
      title="Documentation"
    >
      <svg class="panel-toolbar__docs-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
        <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />
      </svg>
      <span class="panel-toolbar__docs-text">Docs</span>
      <span class="visually-hidden">(opens in a new tab)</span>
    </a>
  </header>
</template>

<style lang="scss">
@use '../styles/mixins';

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  background: light-dark(#ffffffd9, #050505cc);
  backdrop-filter: blur(7px);

  &__title {
    // Takes the free space of a single row, so the controls sit at its end
    flex: 1 0 auto;
    display: flex;
    // The heading and the summary differ in size: centered, their baselines would not meet
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }

  &__logo {
    flex: none;
    align-self: center;
    width: 32px;
    height: 32px;
    // The mark's viewBox has room around the tiles, which would look like a gap.
    // Vertically it also has to stay shorter than the text, or the texts leave the center
    margin: -6px -2px -6px -6px;
  }

  &__heading {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
  }

  &__summary {
    color: var(--text-muted);
    white-space: nowrap;
  }

  &__search {
    position: relative;
    display: flex;
    align-items: center;
    flex: 1 1 200px;
    max-width: 320px;
  }

  &__search-icon {
    position: absolute;
    left: 8px;
    width: 15px;
    height: 15px;
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 2;
    stroke-linecap: round;
    pointer-events: none;
  }

  &__search-input {
    width: 100%;
    min-height: 28px;
    padding: 3px 28px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-base);
    color: inherit;
    font: inherit;

    &:focus-visible {
      outline-offset: -1px;
    }
  }

  &__search-key {
    position: absolute;
    right: 6px;
    padding: 0 5px;
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--text-muted);
    font: 11px/16px var(--font-mono);
    pointer-events: none;
  }

  &__search-input:focus ~ &__search-key,
  &__search-input:not(:placeholder-shown) ~ &__search-key {
    opacity: 0;
  }

  // Lets the groups sit on the toolbar row until a narrow frame gives them their own
  &__settings {
    display: contents;
  }

  &__setting {
    flex: none;
  }

  &__docs {
    // At the right end of its row, however the toolbar wraps
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 28px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    color: var(--text-muted);
    text-decoration: none;
    transition: background-color .15s, color .15s;

    &:hover {
      background: var(--bg-active);
      color: var(--text);
    }
  }

  &__docs-icon {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.75;
    stroke-linejoin: round;
  }

  // Two toolbar rows at most: the search, then the settings on one scrolling line
  @media (max-width: 640px) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;

    &__heading,
    &__summary,
    &__docs-text {
      @include mixins.visually-hidden;
    }

    &__search {
      grid-column: 2 / 4;
      max-width: none;
    }

    &__docs {
      grid-column: 3;
    }

    &__settings {
      grid-column: 1 / 3;
      display: flex;
      gap: 8px;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }
  }
}
</style>
