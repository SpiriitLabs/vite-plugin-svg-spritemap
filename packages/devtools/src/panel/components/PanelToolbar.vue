<script setup lang="ts">
import type { PreviewBackground, SegmentedOption } from '../types'
import { useTemplateRef } from 'vue'
import { useSettings } from '../composables/settings'
import PanelLogo from './PanelLogo.vue'
import PanelSettings from './PanelSettings.vue'
import UiSegmented from './ui/UiSegmented.vue'

const props = defineProps<{
  summary: string
}>()

const emit = defineEmits<{
  /** The down arrow leaves the search field for the icons */
  leave: []
}>()

const query = defineModel<string>('query', { default: '' })

const BACKGROUND_OPTIONS: SegmentedOption<PreviewBackground>[] = [
  { value: 'theme', label: 'Theme', swatch: 'theme' },
  { value: 'light', label: 'Light', swatch: 'light' },
  { value: 'dark', label: 'Dark', swatch: 'dark' },
  { value: 'checker', label: 'Checkerboard', swatch: 'checker' },
]

const { settings } = useSettings()

const search = useTemplateRef('search')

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
      <UiSegmented v-model="settings.bg" class="panel-toolbar__setting" legend="Background" :options="BACKGROUND_OPTIONS" />
      <PanelSettings class="panel-toolbar__setting" />
    </div>

    <a
      class="panel-toolbar__docs"
      href="https://spiriitlabs.github.io/vite-plugin-svg-spritemap/"
      target="_blank"
      rel="noopener"
      title="Documentation"
    >
      <svg class="panel-toolbar__docs-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 7C10 5.4 7.4 5 4 5v13c3.4 0 6 .4 8 2 2-1.6 4.6-2 8-2V5c-3.4 0-6 .4-8 2zM12 7v13" />
      </svg>
      <span class="panel-toolbar__docs-text">Docs</span>
      <span class="visually-hidden">(opens in a new tab)</span>
    </a>
  </header>
</template>

<style lang="scss">
@use '../styles/api' as *;

// A narrow frame has two rows at most: the search, then the settings on one scrolling line
.panel-toolbar {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: rem-calc(8 12);
  align-items: center;
  padding: rem-calc(8 12);
  background: var(--bg-toolbar);
  border-block-end: 1px solid var(--border);
  backdrop-filter: blur(7px);

  &__title {
    // Takes the free space of a single row, so the controls sit at its end
    display: flex;
    flex: 1 0 auto;
    gap: rem-calc(8);

    // The heading and the summary differ in size: centered, their baselines would not meet
    align-items: baseline;
    min-width: 0;
  }

  &__logo {
    flex: none;
    align-self: center;
    width: rem-calc(32);
    height: rem-calc(32);

    // The mark's viewBox has room around the tiles, which would look like a gap.
    // Vertically it also has to stay shorter than the text, or the texts leave the center
    margin-block: rem-calc(-6);
    margin-inline: rem-calc(-6 -2);
  }

  &__heading {
    margin: 0;
    font-size: rem-calc(14);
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
    flex: 1 1 rem-calc(200);
    grid-column: 2 / 4;
    align-items: center;
  }

  &__search-icon {
    position: absolute;
    inset-inline-start: rem-calc(8);
    width: rem-calc(15);
    height: rem-calc(15);
    pointer-events: none;
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 2;
    stroke-linecap: round;
  }

  &__search-input {
    width: 100%;
    min-height: rem-calc(28);
    padding: rem-calc(3 28);
    font: inherit;
    color: inherit;
    background: var(--bg-base);
    border: 1px solid var(--border);
    border-radius: var(--radius);

    &:focus-visible {
      outline-offset: -1px;
    }
  }

  &__search-key {
    position: absolute;
    inset-inline-end: rem-calc(6);
    padding: rem-calc(0 5);

    // The line height is the height of the key
    font: #{rem-calc(11)}/#{rem-calc(16)} var(--font-mono);
    color: var(--text-muted);
    pointer-events: none;
    border: 1px solid var(--border);
    border-radius: rem-calc(4);
  }

  &__search-input:focus ~ &__search-key,
  &__search-input:not(:placeholder-shown) ~ &__search-key {
    opacity: 0;
  }

  &__settings {
    display: flex;
    grid-column: 1 / 3;
    gap: rem-calc(8);
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  &__setting {
    flex: none;
  }

  &__docs {
    --panel-toolbar-docs-background: transparent;
    --panel-toolbar-docs-color: var(--text-muted);

    display: flex;
    grid-column: 3;
    gap: rem-calc(4);
    align-items: center;
    min-height: rem-calc(28);
    padding: rem-calc(0 8);

    // At the end of its row, however the toolbar wraps
    margin-inline-start: auto;
    color: var(--panel-toolbar-docs-color);
    text-decoration: none;
    background: var(--panel-toolbar-docs-background);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    transition: background-color 0.15s, color 0.15s;

    @media (hover: hover) {
      &:hover {
        --panel-toolbar-docs-background: var(--bg-active);
        --panel-toolbar-docs-color: var(--text);
      }
    }
  }

  &__docs-icon {
    width: rem-calc(14);
    height: rem-calc(14);
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.75;
    stroke-linejoin: round;
  }

  @include breakpoint(small down) {
    &__heading,
    &__summary,
    &__docs-text {
      @include visually-hidden;
    }
  }

  @include breakpoint(medium) {
    display: flex;
    flex-wrap: wrap;

    &__search {
      max-width: rem-calc(320);
    }

    // Lets the groups sit on the toolbar row
    &__settings {
      display: contents;
    }
  }
}
</style>
