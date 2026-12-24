<script setup lang="ts">
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtoolsContract'
import { computed, useId, useTemplateRef } from 'vue'
import { useEditor } from '../composables/editor'
import { useFormats } from '../composables/formats'
import { DETAILS_ID, useSelection } from '../composables/selection'
import { useSettings } from '../composables/settings'
import { useToast } from '../composables/toast'
import { cardFormat, FORMATS, formatValue, previewViewBox, sortedVariables } from '../utils/formats'
import IconPreview from './IconPreview.vue'
import UiGlyph from './ui/UiGlyph.vue'

const props = defineProps<{
  spritemap: DevtoolsSpritemap
  icon: DevtoolsIcon
}>()

const { settings } = useSettings()
const { copyAs } = useFormats()
const { isSelected, open, close } = useSelection()
const { openIcon } = useEditor()
const { copied, copy } = useToast()

const id = useId()
const button = useTemplateRef('button')

const variables = computed(() => sortedVariables(props.icon))
const variablesTitle = computed(() => variables.value.map(([name, value]) => `--${name}: ${value}`).join('\n'))
const selected = computed(() => isSelected(props.spritemap, props.icon))
const format = computed(() => cardFormat(copyAs.value, props.spritemap, props.icon))
const formatName = computed(() => FORMATS[format.value].toLowerCase())
const isCopied = computed(() => copied.value === id)

function toggle(): void {
  if (selected.value)
    close()
  else
    open(props.spritemap, props.icon, button.value ?? undefined)
}

function copyIcon(): void {
  copy(formatValue(format.value, props.spritemap, props.icon), id)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey)
    return

  const key = event.key.toLowerCase()
  if (key === 'c') {
    event.preventDefault()
    copyIcon()
  }
  else if (key === 'e') {
    event.preventDefault()
    openIcon(props.spritemap, props.icon)
  }
}
</script>

<template>
  <li
    class="icon-card"
    :class="{
      'icon-card--small': settings.size === 's',
      'is-selected': selected,
      'is-copied': isCopied,
    }"
  >
    <button
      ref="button"
      type="button"
      class="icon-card__button"
      :title="props.icon.file"
      :aria-controls="DETAILS_ID"
      :aria-expanded="selected"
      @click="toggle"
      @keydown="onKeydown"
    >
      <IconPreview
        :href="`${props.spritemap.href}#${props.icon.symbolId}`"
        :view-box="previewViewBox(props.icon)"
        :background="settings.bg"
      />
      <span class="icon-card__label">
        <span class="icon-card__name">{{ props.icon.id }}</span>
        <span class="icon-card__meta">
          <span class="icon-card__size">{{ props.icon.width }}×{{ props.icon.height }}</span>
          <span v-if="props.icon.currentColor || variables.length > 0" class="icon-card__chips">
            <span v-if="props.icon.currentColor" class="icon-card__color" title="Paints with currentColor">color</span>
            <span v-if="variables.length > 0" class="icon-card__vars" :title="variablesTitle">{{ variables.length }}<span class="icon-card__vars-word">{{ variables.length === 1 ? ' var' : ' vars' }}</span></span>
          </span>
        </span>
      </span>
    </button>
    <button
      type="button"
      class="icon-card__copy"
      :title="`Copy ${formatName} (C)`"
      :aria-label="`Copy ${formatName} of ${props.icon.id}`"
      @click="copyIcon"
    >
      <UiGlyph :name="isCopied ? 'check' : 'copy'" />
    </button>
  </li>
</template>

<style lang="scss">
@use '../styles/api' as *;

.icon-card {
  position: relative;

  &__button {
    --icon-card-border: var(--border);

    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    font: inherit;
    color: inherit;
    text-align: start;
    cursor: pointer;

    // Keeps a card focused with the arrow keys clear of the sticky toolbar
    scroll-margin-block: calc(var(--toolbar-height, #{rem-calc(45)}) + #{rem-calc(8)}) rem-calc(8);
    background: var(--bg-base);
    border: 1px solid var(--icon-card-border);
    border-radius: var(--radius);
    transition: border-color 0.15s, box-shadow 0.15s;

    @media (hover: hover) {
      &:hover {
        --icon-card-border: var(--primary);
      }
    }

    &:focus-visible {
      outline-offset: 1px;
    }
  }

  &.is-selected &__button {
    --icon-card-border: var(--primary);
  }

  // The card whose copy button was just used
  &.is-copied &__button {
    --icon-card-border: var(--primary);

    box-shadow: 0 0 0 3px var(--primary-soft);
  }

  &__label {
    display: flex;
    flex-direction: column;
    gap: rem-calc(2);
    min-width: 0;
    padding: rem-calc(6 8 7);
    border-block-start: 1px solid var(--border);
  }

  &__name {
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(12);
    white-space: nowrap;
  }

  // The chips move to a line of their own rather than squeeze the size out
  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: rem-calc(4);
    align-items: center;
    min-width: 0;
    font-size: rem-calc(11);
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
  }

  &__size {
    min-width: 0;
    margin-inline-end: auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: rem-calc(4);
    min-width: 0;
  }

  // Part of the card: says the icon has variables or paints with currentColor, which its details let you try
  &__vars,
  &__color {
    --icon-card-chip-background: var(--primary-soft);
    --icon-card-chip-color: var(--primary);

    flex: none;
    padding: rem-calc(0 4);
    font-family: var(--font-mono);
    font-size: rem-calc(10);

    // The height of the chip
    line-height: rem-calc(16);
    color: var(--icon-card-chip-color);
    white-space: pre;
    background: var(--icon-card-chip-background);
    border-radius: rem-calc(4);
  }

  &.is-selected &__vars,
  &.is-selected &__color {
    --icon-card-chip-background: var(--primary);
    --icon-card-chip-color: var(--bg-base);
  }

  // Copies the icon in the Copy as format. Its own chip, since the preview background can be anything
  &__copy {
    --ui-glyph-size: #{rem-calc(15)};
    --icon-card-copy-border: var(--border);
    --icon-card-copy-color: var(--text);

    position: absolute;
    inset-block-start: rem-calc(6);
    inset-inline-end: rem-calc(6);
    display: grid;
    place-items: center;
    width: rem-calc(28);
    height: rem-calc(28);
    padding: 0;
    color: var(--icon-card-copy-color);
    cursor: pointer;
    background: var(--bg-base);
    border: 1px solid var(--icon-card-copy-border);
    border-radius: var(--radius);
    box-shadow: var(--shadow-hard);
    transition: opacity 0.15s, border-color 0.15s, color 0.15s;

    // Hidden only where a pointer can hover: a touch screen always shows it
    @media (hover: hover) {
      opacity: 0;

      &:hover {
        --icon-card-copy-border: var(--primary);
        --icon-card-copy-color: var(--primary);
      }
    }
  }

  @media (hover: hover) {
    &:hover &__copy {
      opacity: 1;
    }
  }

  &:focus-within &__copy,
  &.is-copied &__copy {
    opacity: 1;
  }

  &.is-copied &__copy {
    --icon-card-copy-border: var(--primary);
    --icon-card-copy-color: var(--primary);
  }

  // A small card only has room for the count
  &--small &__vars-word {
    display: none;
  }

  &--small &__copy {
    inset-block-start: rem-calc(4);
    inset-inline-end: rem-calc(4);
    width: rem-calc(24);
    height: rem-calc(24);
  }
}
</style>
