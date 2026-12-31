<script setup lang="ts">
const props = withDefaults(defineProps<{
  message: string
  failed?: boolean
  /** The message is the same as the previous one */
  repeated?: boolean
}>(), { failed: false, repeated: false })
</script>

<template>
  <!--
    Always in the page and shown with opacity: a live region only announces what changes inside it.
    VoiceOver skips a message identical to the previous one, hence the no-break space: out of the flow,
    because in the text it would widen the toast
  -->
  <div
    class="ui-toast"
    :class="{ 'is-visible': props.message !== '', 'is-failed': props.failed }"
    role="status"
  >
    {{ props.message }}<span v-if="props.repeated" class="visually-hidden">&nbsp;</span>
  </div>
</template>

<style lang="scss">
@use '../../styles/api' as *;

.ui-toast {
  --ui-toast-border: var(--border);

  padding: rem-calc(6 12);
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: var(--font-mono);
  font-size: rem-calc(12);
  white-space: nowrap;
  pointer-events: none;
  background: var(--bg-base);
  border: 1px solid var(--ui-toast-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-soft);
  opacity: 0;
  translate: -50% 0;
  transition: opacity 0.15s;

  @media (prefers-reduced-motion: no-preference) {
    translate: -50% rem-calc(8);
    transition: opacity 0.15s, translate 0.15s;
  }

  &.is-visible {
    opacity: 1;
    translate: -50% 0;
  }

  &.is-failed {
    --ui-toast-border: var(--error-border);

    color: var(--error-text);
  }
}
</style>
