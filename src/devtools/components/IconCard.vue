<script setup lang="ts">
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'
import { computed, useId, useTemplateRef } from 'vue'
import { useEditor } from '../composables/editor'
import { DETAILS_ID, useSelection } from '../composables/selection'
import { useSettings } from '../composables/settings'
import { useToast } from '../composables/toast'
import { FORMATS, formatValue, previewViewBox, quickFormat, sortedVariables } from '../utils/formats'
import IconPreview from './IconPreview.vue'
import UiGlyph from './ui/UiGlyph.vue'

const props = defineProps<{
  spritemap: DevtoolsSpritemap
  icon: DevtoolsIcon
}>()

const { settings } = useSettings()
const { isSelected, open, close } = useSelection()
const { openIcon } = useEditor()
const { copied, copy } = useToast()

const id = useId()
const button = useTemplateRef('button')

const variables = computed(() => sortedVariables(props.icon))
const variablesTitle = computed(() => variables.value.map(([name, value]) => `--${name}: ${value}`).join('\n'))
const selected = computed(() => isSelected(props.spritemap, props.icon))
const format = computed(() => quickFormat(settings.value.copy, props.spritemap))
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
          <span v-if="props.icon.currentColor" class="icon-card__color" title="Paints with currentColor">color</span>
          <span v-if="variables.length > 0" class="icon-card__vars" :title="variablesTitle">{{ variables.length }}<span class="icon-card__vars-word">{{ variables.length === 1 ? ' var' : ' vars' }}</span></span>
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
.icon-card {
  position: relative;

  &__button {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-base);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    // Keeps a card focused with the arrow keys clear of the sticky toolbar
    scroll-margin: calc(var(--toolbar-height, 45px) + 8px) 0 8px;
    transition: border-color .15s, box-shadow .15s;

    &:hover {
      border-color: var(--primary);
    }

    &:focus-visible {
      outline-offset: 1px;
    }
  }

  &.is-selected &__button {
    border-color: var(--primary);
  }

  // The card whose copy button was just used
  &.is-copied &__button {
    border-color: var(--primary);
    box-shadow: 0 0 0 3px var(--primary-soft);
  }

  &__label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 6px 8px 7px;
    border-top: 1px solid var(--border);
  }

  &__name {
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    color: var(--text-muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  &__size {
    min-width: 0;
    margin-right: auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // Part of the card: says the icon has variables or paints with currentColor, which its details let you try
  &__vars,
  &__color {
    flex: none;
    padding: 0 4px;
    border-radius: 4px;
    background: var(--primary-soft);
    color: var(--primary);
    font-family: var(--font-mono);
    font-size: 10px;
    line-height: 16px;
    white-space: pre;
  }

  &.is-selected &__vars,
  &.is-selected &__color {
    background: var(--primary);
    color: var(--bg-base);
  }

  // Copies the icon in the Copy as format. Its own chip, since the preview background can be anything
  &__copy {
    --ui-glyph-size: 15px;

    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-base);
    color: var(--text);
    box-shadow: 0 1px 3px #0002;
    cursor: pointer;
    transition: opacity .15s, border-color .15s, color .15s;

    // Hidden only where a pointer can hover: a touch screen always shows it
    @media (hover: hover) {
      opacity: 0;
    }

    &:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
  }

  &:hover &__copy,
  &:focus-within &__copy,
  &.is-copied &__copy {
    opacity: 1;
  }

  &.is-copied &__copy {
    border-color: var(--primary);
    color: var(--primary);
  }

  // A small card only has room for the count
  &--small &__vars-word {
    display: none;
  }

  &--small &__copy {
    top: 4px;
    right: 4px;
    width: 24px;
    height: 24px;
  }
}
</style>
