<script setup lang="ts">
const props = withDefaults(defineProps<{
  message: string
  failed?: boolean
}>(), { failed: false })
</script>

<template>
  <!-- Always in the page and shown with opacity: a live region only announces what changes inside it -->
  <div
    class="ui-toast"
    :class="{ 'is-visible': props.message !== '', 'is-failed': props.failed }"
    role="status"
  >
    {{ props.message }}
  </div>
</template>

<style lang="scss">
.ui-toast {
  padding: 6px 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-base);
  box-shadow: 0 4px 16px #0002;
  font-family: var(--font-mono);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0;
  translate: -50% 0;
  transition: opacity .15s;
  pointer-events: none;

  @media (prefers-reduced-motion: no-preference) {
    translate: -50% 8px;
    transition: opacity .15s, translate .15s;
  }

  &.is-visible {
    opacity: 1;
    translate: -50% 0;
  }

  &.is-failed {
    border-color: #f871714d;
    color: light-dark(#dc2626, #f87171);
  }
}
</style>
