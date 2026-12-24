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
@use '../styles/api' as *;

.variable-field {
  &__head {
    display: flex;
    gap: rem-calc(8);
    align-items: baseline;
    margin-block-end: rem-calc(4);
  }

  &__name {
    font-family: var(--font-mono);
    font-size: rem-calc(12);
  }

  &__default {
    --variable-field-default-border: var(--border);
    --variable-field-default-color: var(--text-muted);

    min-width: 0;
    padding: rem-calc(0 5);
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(11);
    color: var(--variable-field-default-color);
    white-space: nowrap;
    cursor: pointer;
    background: none;
    border: 1px solid var(--variable-field-default-border);
    border-radius: var(--radius-full);

    @media (hover: hover) {
      &:hover {
        --variable-field-default-border: var(--primary);
        --variable-field-default-color: var(--primary);
      }
    }
  }

  &__control {
    position: relative;
    display: flex;
    align-items: center;
  }

  &__input {
    --variable-field-input-border: var(--border);

    width: 100%;
    min-height: rem-calc(28);
    padding-block: rem-calc(3);
    padding-inline: rem-calc(30 8);
    font: #{rem-calc(12)} var(--font-mono);
    color: inherit;
    background: var(--bg-active);
    border: 1px solid var(--variable-field-input-border);
    border-radius: var(--radius);

    &:focus {
      --variable-field-input-border: var(--primary);

      outline: none;
    }
  }

  &__swatch,
  &__picker {
    position: absolute;
    inset-inline-start: rem-calc(7);
    width: rem-calc(16);
    height: rem-calc(16);
    border: 1px solid var(--border-strong);
    border-radius: rem-calc(4);
  }

  &__picker {
    padding: 0;
    cursor: pointer;
    background: none;

    &::-webkit-color-swatch-wrapper {
      padding: 0;
    }

    &::-webkit-color-swatch {
      border: 0;
      border-radius: rem-calc(3);
    }

    &.is-unknown {
      opacity: 0.4;
    }
  }
}
</style>
