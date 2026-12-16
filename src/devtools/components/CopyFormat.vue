<script setup lang="ts">
import type { CopyFormat } from '../types'
import { computed, useId } from 'vue'
import { useToast } from '../composables/toast'
import { FORMATS } from '../utils/formats'
import { highlight } from '../utils/highlight'

const props = defineProps<{
  format: CopyFormat
  value: string
}>()

const { copied, copy } = useToast()

const id = useId()

const tokens = computed(() => highlight(props.value))
</script>

<template>
  <button
    type="button"
    class="copy-format"
    :class="{ 'is-copied': copied === id }"
    :data-format="props.format"
    :title="`Copy ${props.value}`"
    @click="copy(props.value, id)"
  >
    <span class="copy-format__label">{{ FORMATS[props.format] }}</span>
    <code class="copy-format__value">
      <span
        v-for="(token, index) in tokens"
        :key="index"
        :class="token.type && `copy-format__token--${token.type}`"
      >{{ token.text }}</span>
    </code>
  </button>
</template>

<style lang="scss">
.copy-format {
  display: flex;
  align-items: baseline;
  gap: 8px;
  width: 100%;
  min-height: 26px;
  padding: 3px 6px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--bg-active);
  }

  &.is-copied {
    border-color: var(--primary);
    background: var(--primary-soft);
  }

  &__label {
    flex: none;
    width: 62px;
    color: var(--text-muted);
    font-size: 12px;
  }

  &__value {
    min-width: 0;
    overflow: hidden;
    font-family: var(--font-mono);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // Vitesse, the theme of Vite DevTools, darkened where needed for a 4.5:1 contrast
  &__token--string {
    color: light-dark(#a0584a, #c98a7d);
  }

  &__token--tag,
  &__token--keyword {
    color: light-dark(#1e754f, #4d9375);
  }

  &__token--attr {
    color: light-dark(#85731a, #bd976a);
  }

  &__token--fn {
    color: light-dark(#4f7a33, #80a665);
  }
}
</style>
