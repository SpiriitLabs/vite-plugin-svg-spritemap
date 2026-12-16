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
