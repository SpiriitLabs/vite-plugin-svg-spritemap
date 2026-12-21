<script setup lang="ts">
import { useTemplateRef } from 'vue'

const props = defineProps<{
  /** The id of the element it resizes */
  controls: string
  min: number
  max: number
  now: number
}>()

const emit = defineEmits<{
  resize: [width: number]
  reset: []
}>()

const resizing = defineModel<boolean>('resizing', { default: false })

const root = useTemplateRef('root')

let startX = 0
let startWidth = 0

function onPointerdown(event: PointerEvent): void {
  if (event.button !== 0)
    return
  event.preventDefault()
  startX = event.clientX
  startWidth = props.now
  root.value?.setPointerCapture(event.pointerId)
  resizing.value = true
}

function onPointermove(event: PointerEvent): void {
  // The panel sits on the right: dragging left widens it
  if (resizing.value)
    emit('resize', startWidth + startX - event.clientX)
}

function onKeydown(event: KeyboardEvent): void {
  const step = event.shiftKey
    ? 64
    : 16
  const next = {
    ArrowLeft: props.now + step,
    ArrowRight: props.now - step,
    Home: props.min,
    End: props.max,
  }[event.key]
  if (next == null)
    return
  event.preventDefault()
  emit('resize', next)
}
</script>

<template>
  <div
    ref="root"
    class="panel-resizer"
    :class="{ 'is-resizing': resizing }"
    role="separator"
    aria-orientation="vertical"
    aria-label="Resize the details"
    :aria-controls="props.controls"
    :aria-valuemin="props.min"
    :aria-valuemax="props.max"
    :aria-valuenow="props.now"
    title="Drag to resize, double-click to reset"
    tabindex="0"
    @pointerdown="onPointerdown"
    @pointermove="onPointermove"
    @lostpointercapture="resizing = false"
    @dblclick="emit('reset')"
    @keydown="onKeydown"
  />
</template>

<style lang="scss">
@use '../styles/api' as *;

.panel-resizer {
  --panel-resizer-line: transparent;

  width: rem-calc(9);
  touch-action: none;
  cursor: col-resize;

  &::after {
    position: absolute;
    inset: rem-calc(0 3);
    content: '';
    background: var(--panel-resizer-line);
    transition: background-color 0.15s;
  }

  @media (hover: hover) {
    &:hover {
      --panel-resizer-line: var(--primary);
    }
  }

  // The line itself is the focus indicator
  &:focus-visible {
    --panel-resizer-line: var(--primary);

    outline: none;
  }

  &.is-resizing {
    --panel-resizer-line: var(--primary);
  }
}
</style>
