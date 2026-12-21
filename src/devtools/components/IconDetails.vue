<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { useEditor } from '../composables/editor'
import { useFormats } from '../composables/formats'
import { DETAILS_ID, useSelection } from '../composables/selection'
import { useSettings } from '../composables/settings'
import { useToast } from '../composables/toast'
import { detailFormats, formatValue, previewViewBox, sortedVariables } from '../utils/formats'
import CopyFormat from './CopyFormat.vue'
import IconPreview from './IconPreview.vue'
import UiGlyph from './ui/UiGlyph.vue'
import VariableField from './VariableField.vue'

const SHORTCUTS = [
  {
    keys: ['/'],
    action: 'Search',
  },
  {
    keys: ['←', '→', '↑', '↓'],
    action: 'Move between icons',
  },
  {
    keys: ['Enter'],
    action: 'Open the details',
  },
  {
    keys: ['C'],
    action: 'Copy the focused icon',
  },
  {
    keys: ['E'],
    action: 'Open the icon in your editor',
  },
  {
    keys: ['Esc'],
    action: 'Close the details',
  },
]

const MIXIN_LANGS = {
  scss: 'SCSS',
  less: 'Less',
  styl: 'Stylus',
}

const { settings } = useSettings()
const { selected, current, overrides, color, typedValues, opener, close, setOverride, setColor, resetOverrides } = useSelection()
const { openIcon } = useEditor()
const { shownInDetails } = useFormats()
const { copied, copy } = useToast()

const fileId = useId()
const declarationsId = useId()
const root = useTemplateRef('root')

const variables = computed(() => current.value
  ? sortedVariables(current.value.icon)
  : [])

const formats = computed(() => {
  if (!current.value)
    return []
  const { spritemap, icon } = current.value
  return shownInDetails(detailFormats(spritemap, icon)).map(format => ({
    format,
    value: formatValue(format, spritemap, icon, typedValues.value, color.value),
  }))
})

const hasOverrides = computed(() => typedValues.value.length > 0 || color.value !== '')

/** The values typed as declarations, or the defaults of the variables until one is */
const declarations = computed(() => [
  ...(color.value
    ? [`color: ${color.value};`]
    : []),
  ...(hasOverrides.value
    ? typedValues.value
    : variables.value).map(([name, value]) => `--${name}: ${value};`),
].join('\n'))

// Runs before the details are redrawn, while the focus is still where the user left it
watch(selected, async (icon) => {
  if (icon) {
    await nextTick()
    if (root.value) {
      root.value.scrollTop = 0
      root.value.focus()
    }
  }
  else if (root.value?.contains(document.activeElement) && opener.value?.isConnected) {
    opener.value.focus()
  }
})
</script>

<template>
  <aside :id="DETAILS_ID" ref="root" class="icon-details" aria-label="Icon details" tabindex="-1">
    <div v-if="!current" class="icon-details__empty">
      <p class="icon-details__hint">
        Click an icon to see its details, every way to copy it and its variables.
      </p>
      <dl class="icon-details__keys">
        <template v-for="shortcut in SHORTCUTS" :key="shortcut.action">
          <dt class="icon-details__keys-term">
            <kbd v-for="key in shortcut.keys" :key class="icon-details__key">{{ key }}</kbd>
          </dt>
          <dd class="icon-details__keys-action">
            {{ shortcut.action }}
          </dd>
        </template>
      </dl>
    </div>

    <div v-else class="icon-details__body">
      <header class="icon-details__header">
        <h2 class="icon-details__title">
          {{ current.icon.id }}
        </h2>
        <button type="button" class="icon-details__close" aria-label="Close the details" @click="close">
          <UiGlyph name="close" />
        </button>
      </header>

      <div class="icon-details__source">
        <button
          type="button"
          class="icon-details__file"
          :class="{ 'is-copied': copied === fileId }"
          title="Copy the file path"
          @click="copy(current.icon.file, fileId)"
        >
          {{ current.icon.file }}
        </button>
        <button
          type="button"
          class="icon-details__edit"
          title="Open in editor (E)"
          @click="openIcon(current.spritemap, current.icon)"
        >
          <UiGlyph name="edit" />
          <span class="visually-hidden">Open in editor</span>
        </button>
      </div>
      <p class="icon-details__meta">
        {{ current.icon.width }}×{{ current.icon.height }} · viewBox {{ current.icon.viewBox.join(' ') }}
      </p>

      <IconPreview
        class="icon-details__preview"
        :href="`${current.spritemap.href}#${current.icon.symbolId}`"
        :view-box="previewViewBox(current.icon)"
        :background="settings.bg"
        :variables="overrides"
        :color
        large
      />

      <h3 class="icon-details__heading">
        Copy
      </h3>
      <p v-if="current.spritemap.mixin && current.icon.noMixin" class="icon-details__note">
        No mixin for this icon: a {{ MIXIN_LANGS[current.spritemap.mixin.lang] }} stylesheet can't hold its id, so it is left out. Give it a plain id with <code>idify</code>.
      </p>
      <ul class="icon-details__formats">
        <li v-for="row in formats" :key="row.format">
          <CopyFormat :format="row.format" :value="row.value" />
        </li>
      </ul>

      <div v-if="current.icon.currentColor || variables.length > 0" class="icon-details__variables">
        <template v-if="current.icon.currentColor">
          <h3 class="icon-details__heading">
            Color
          </h3>
          <!-- The icon paints with `currentColor`, which is the `color` of where it is used -->
          <ul class="icon-details__fields">
            <VariableField
              name="color"
              label="color"
              fallback="currentColor"
              picker
              :model-value="color"
              @update:model-value="setColor"
            />
          </ul>
        </template>
        <template v-if="variables.length > 0">
          <h3 class="icon-details__heading">
            Variables
          </h3>
          <!-- An older dev server sends no `themable`: the spritemap keeps its `var()` by default -->
          <p v-if="current.spritemap.themable === false" class="icon-details__note">
            This spritemap is built with <code>variables.spritemap: 'resolve'</code>, so the defaults are baked in and a value can't be previewed here.
          </p>
          <ul class="icon-details__fields">
            <VariableField
              v-for="[name, fallback] in variables"
              :key="name"
              :name
              :fallback
              :current-color="color"
              :model-value="overrides[name] ?? ''"
              @update:model-value="setOverride(name, $event)"
            />
          </ul>
        </template>
        <div class="icon-details__actions">
          <button
            type="button"
            class="icon-details__action"
            :class="{ 'is-copied': copied === declarationsId }"
            :disabled="declarations === ''"
            @click="copy(declarations, declarationsId)"
          >
            {{ hasOverrides || variables.length === 0 ? 'Copy CSS' : 'Copy defaults as CSS' }}
          </button>
          <button type="button" class="icon-details__action" :disabled="!hasOverrides" @click="resetOverrides">
            Reset
          </button>
        </div>
      </div>
    </div>
  </aside>
</template>

<style lang="scss">
@use '../styles/api' as *;

// A narrow frame shows it as a sheet at the bottom
.icon-details {
  padding: rem-calc(0 12 12);
  overflow-y: auto;
  background: var(--bg-base);
  border-block-start: 1px solid var(--border);
  box-shadow: var(--shadow-details-sheet);

  // Focused by script when an icon opens, which is no place to show a ring
  &:focus {
    outline: none;
  }

  @include breakpoint(large) {
    border-block-start: 0;
    border-inline-start: 1px solid var(--border);
    box-shadow: none;
  }

  &__empty {
    padding-block-start: rem-calc(14);
    font-size: rem-calc(12);
    color: var(--text-muted);
  }

  &__hint {
    margin: rem-calc(0 0 14);
  }

  &__keys {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: rem-calc(6 10);
    align-items: center;
    margin: 0;
  }

  &__keys-term {
    display: flex;
    gap: rem-calc(3);
  }

  &__keys-action {
    margin: 0;
  }

  &__key {
    min-width: rem-calc(18);
    padding: rem-calc(0 4);

    // The line height is the height of the key
    font: #{rem-calc(11)}/#{rem-calc(16)} var(--font-mono);
    text-align: center;
    border: 1px solid var(--border);
    border-radius: rem-calc(4);
  }

  &__header {
    position: sticky;
    inset-block-start: 0;
    z-index: var(--z-index-sticky);
    display: flex;
    gap: rem-calc(8);
    align-items: center;
    padding: rem-calc(10 0 4);
    background: var(--bg-base);
  }

  &__title {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(13);
    font-weight: 600;
    white-space: nowrap;
  }

  &__close,
  &__edit {
    --ui-glyph-size: #{rem-calc(14)};
    --icon-details-button-background: transparent;
    --icon-details-button-color: var(--text-muted);

    display: grid;
    flex: none;
    place-items: center;
    width: rem-calc(24);
    height: rem-calc(24);
    padding: 0;
    color: var(--icon-details-button-color);
    cursor: pointer;
    background: var(--icon-details-button-background);
    border: 0;
    border-radius: rem-calc(4);

    @media (hover: hover) {
      &:hover {
        --icon-details-button-background: var(--bg-active);
        --icon-details-button-color: var(--text);
      }
    }
  }

  &__close {
    margin-inline-start: auto;
  }

  &__source {
    display: flex;
    gap: rem-calc(4);
    align-items: center;
  }

  &__file {
    --icon-details-file-color: var(--text-muted);

    min-width: 0;
    padding: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(11);
    color: var(--icon-details-file-color);
    text-align: start;
    white-space: nowrap;
    cursor: pointer;
    background: none;
    border: 0;

    @media (hover: hover) {
      &:hover {
        --icon-details-file-color: var(--primary);
      }
    }

    &.is-copied {
      --icon-details-file-color: var(--primary);
    }
  }

  &__meta {
    margin: rem-calc(2 0 10);
    font-size: rem-calc(11);
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
  }

  &__heading {
    margin: rem-calc(14 0 6);
    font-size: rem-calc(11);
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  &__formats {
    display: flex;
    flex-direction: column;
    gap: rem-calc(2);
    padding: 0;
    margin: 0;
    list-style: none;
  }

  &__note {
    padding: rem-calc(6 8);
    margin: rem-calc(0 0 10);
    font-size: rem-calc(12);
    color: var(--warning-text);
    background: var(--warning-bg);
    border-radius: var(--radius);
  }

  &__fields {
    display: flex;
    flex-direction: column;
    gap: rem-calc(10);
    padding: 0;
    margin: rem-calc(0 0 12);
    list-style: none;
  }

  &__actions {
    display: flex;
    gap: rem-calc(6);
  }

  &__action {
    --icon-details-action-background: transparent;
    --icon-details-action-border: var(--border);
    --icon-details-action-color: currentcolor;

    min-height: rem-calc(28);
    padding: rem-calc(0 10);
    font: inherit;
    color: var(--icon-details-action-color);
    cursor: pointer;
    background: var(--icon-details-action-background);
    border: 1px solid var(--icon-details-action-border);
    border-radius: var(--radius);

    @media (hover: hover) {
      &:hover {
        --icon-details-action-background: var(--bg-active);
      }
    }

    &.is-copied {
      --icon-details-action-border: var(--primary);
      --icon-details-action-color: var(--primary);
    }

    &:disabled {
      --icon-details-action-background: transparent;
      --icon-details-action-color: var(--text-muted);

      cursor: default;
      opacity: 0.6;
    }
  }
}
</style>
