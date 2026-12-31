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
@use '../styles/api' as *;

.copy-format {
  --copy-format-background: transparent;
  --copy-format-border: transparent;

  display: flex;
  gap: rem-calc(8);
  align-items: baseline;
  width: 100%;
  min-height: rem-calc(26);
  padding: rem-calc(3 6);
  font: inherit;
  color: inherit;
  text-align: start;
  cursor: pointer;
  background: var(--copy-format-background);
  border: 1px solid var(--copy-format-border);
  border-radius: rem-calc(4);

  @media (hover: hover) {
    &:hover {
      --copy-format-background: var(--bg-active);
    }
  }

  &.is-copied {
    --copy-format-background: var(--primary-soft);
    --copy-format-border: var(--primary);
  }

  &__label {
    flex: none;
    width: rem-calc(62);
    font-size: rem-calc(12);
    color: var(--text-muted);
  }

  &__value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(12);
    white-space: nowrap;
  }

  &__token--string {
    color: var(--syntax-string);
  }

  &__token--tag,
  &__token--keyword {
    color: var(--syntax-keyword);
  }

  &__token--attr {
    color: var(--syntax-attr);
  }

  &__token--fn {
    color: var(--syntax-fn);
  }
}
</style>
