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
  return shownInDetails(detailFormats(spritemap)).map(format => ({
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
.icon-details {
  padding: 0 12px 12px;
  overflow-y: auto;
  border-left: 1px solid var(--border);
  background: var(--bg-base);

  // Focused by script when an icon opens, which is no place to show a ring
  &:focus {
    outline: none;
  }

  // A narrow frame shows it as a sheet at the bottom
  @media (max-width: 720px) {
    border-top: 1px solid var(--border);
    border-left: 0;
    box-shadow: 0 -8px 24px #0003;
  }

  &__empty {
    padding-top: 14px;
    color: var(--text-muted);
    font-size: 12px;
  }

  &__hint {
    margin: 0 0 14px;
  }

  &__keys {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 10px;
    align-items: center;
    margin: 0;
  }

  &__keys-term {
    display: flex;
    gap: 3px;
  }

  &__keys-action {
    margin: 0;
  }

  &__key {
    min-width: 18px;
    padding: 0 4px;
    border: 1px solid var(--border);
    border-radius: 4px;
    font: 11px/16px var(--font-mono);
    text-align: center;
  }

  &__header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 0 4px;
    background: var(--bg-base);
  }

  &__title {
    margin: 0;
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__close,
  &__edit {
    --ui-glyph-size: 14px;

    display: grid;
    flex: none;
    place-items: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text-muted);
    cursor: pointer;

    &:hover {
      background: var(--bg-active);
      color: var(--text);
    }
  }

  &__close {
    margin-left: auto;
  }

  &__source {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  &__file {
    min-width: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    background: none;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;

    &:hover,
    &.is-copied {
      color: var(--primary);
    }
  }

  &__meta {
    margin: 2px 0 10px;
    color: var(--text-muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  &__heading {
    margin: 14px 0 6px;
    color: var(--text-muted);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
  }

  &__formats {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  &__note {
    margin: 0 0 10px;
    padding: 6px 8px;
    border-radius: var(--radius);
    background: light-dark(#fef3c7, #422006);
    color: light-dark(#92400e, #fcd34d);
    font-size: 12px;
  }

  &__fields {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
  }

  &__actions {
    display: flex;
    gap: 6px;
  }

  &__action {
    min-height: 28px;
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;

    &:hover:enabled {
      background: var(--bg-active);
    }

    &.is-copied {
      border-color: var(--primary);
      color: var(--primary);
    }

    &:disabled {
      color: var(--text-muted);
      cursor: default;
      opacity: .6;
    }
  }
}
</style>
