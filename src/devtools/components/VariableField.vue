<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { isColor, toHex } from '../utils/color'

const props = withDefaults(defineProps<{
  name: string
  /** The default the icon declares, empty when it has none */
  fallback: string
  /** What the field is called, `--name` unless given */
  label?: string
  /** Offers the picker whatever the default, for a field that only holds a color */
  picker?: boolean
  /** The color typed for the icon, which `currentColor` in a value stands for */
  currentColor?: string
}>(), {
  picker: false,
  currentColor: '',
})

/** The value typed, empty while the default applies */
const model = defineModel<string>({ default: '' })

const id = useId()
const input = useTemplateRef('input')

const label = computed(() => props.label ?? `--${props.name}`)
const value = computed(() => model.value || props.fallback)
const hasPicker = computed(() => props.picker || isColor(props.fallback))
const hex = computed(() => toHex(value.value, props.currentColor))
const hasSwatch = computed(() => !hasPicker.value && isColor(value.value))

function pick(event: Event): void {
  model.value = (event.target as HTMLInputElement).value
}

function restore(): void {
  model.value = ''
  input.value?.focus()
}
</script>

<template>
  <li class="variable-field">
    <span class="variable-field__head">
      <label :for="id">
        <code class="variable-field__name">{{ label }}</code>
      </label>
      <!-- Shown once a value is typed: says what the default was, and brings it back -->
      <button
        v-if="model !== ''"
        type="button"
        class="variable-field__default"
        title="Back to the default"
        @click="restore"
      >
        {{ props.fallback ? `default ${props.fallback}` : 'no default' }}
      </button>
    </span>
    <span class="variable-field__control">
      <input
        v-if="hasPicker"
        type="color"
        class="variable-field__picker"
        :class="{ 'is-unknown': hex === null }"
        :value="hex ?? '#000000'"
        :aria-label="`Pick ${label}`"
        tabindex="-1"
        @input="pick"
      >
      <span
        v-else-if="hasSwatch"
        class="variable-field__swatch"
        :style="{ background: value, color: props.currentColor || undefined }"
        aria-hidden="true"
      />
      <input
        :id
        ref="input"
        v-model.trim="model"
        class="variable-field__input"
        type="text"
        :placeholder="props.fallback || 'no default'"
        autocomplete="off"
        spellcheck="false"
      >
    </span>
  </li>
</template>

<style lang="scss">
.variable-field {
  &__head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 4px;
  }

  &__name {
    font-family: var(--font-mono);
    font-size: 12px;
  }

  &__default {
    min-width: 0;
    padding: 0 5px;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: none;
    cursor: pointer;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;

    &:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
  }

  &__control {
    position: relative;
    display: flex;
    align-items: center;
  }

  &__input {
    width: 100%;
    min-height: 28px;
    padding: 3px 8px 3px 30px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-active);
    color: inherit;
    font: 12px var(--font-mono);

    &:focus {
      border-color: var(--primary);
      outline: none;
    }
  }

  &__swatch,
  &__picker {
    position: absolute;
    left: 7px;
    width: 16px;
    height: 16px;
    border: 1px solid #8886;
    border-radius: 4px;
  }

  &__picker {
    padding: 0;
    background: none;
    cursor: pointer;

    &::-webkit-color-swatch-wrapper {
      padding: 0;
    }

    &::-webkit-color-swatch {
      border: 0;
      border-radius: 3px;
    }

    &.is-unknown {
      opacity: .4;
    }
  }
}
</style>
