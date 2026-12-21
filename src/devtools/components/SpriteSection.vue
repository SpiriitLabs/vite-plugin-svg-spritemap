<script setup lang="ts">
import type { DevtoolsIcon, DevtoolsSpritemap } from '@/helpers/devtools'
import { computed, ref, watch } from 'vue'
import { useSettings } from '../composables/settings'
import IconCard from './IconCard.vue'
import UiGlyph from './ui/UiGlyph.vue'

const props = defineProps<{
  spritemap: DevtoolsSpritemap
  /** The icons the search keeps */
  icons: DevtoolsIcon[]
  query: string
}>()

const { settings, toggleCollapsed } = useSettings()

const searching = computed(() => props.query !== '')
/** A search opens every section with a match, so closing one then is not a choice to remember */
const closedWhileSearching = ref(false)

const open = computed(() => searching.value
  ? !closedWhileSearching.value
  : !settings.value.collapsed.includes(props.spritemap.name))

const count = computed(() => searching.value
  ? `${props.icons.length}/${props.spritemap.icons.length}`
  : String(props.spritemap.icons.length))

watch(() => props.query, () => {
  closedWhileSearching.value = false
})

function toggle(): void {
  if (searching.value)
    closedWhileSearching.value = !closedWhileSearching.value
  else
    toggleCollapsed(props.spritemap.name)
}
</script>

<template>
  <details class="sprite-section" :open>
    <!-- Prevented: the browser would toggle the element after the state has already set `open` -->
    <summary class="sprite-section__summary" @click.prevent="toggle">
      <UiGlyph class="sprite-section__chevron" name="chevron" />
      <span class="sprite-section__name">{{ props.spritemap.name }}</span>
      <span class="sprite-section__route">{{ props.spritemap.route }}</span>
      <span class="sprite-section__count">{{ count }}</span>
    </summary>
    <ul class="sprite-section__grid">
      <IconCard v-for="icon in props.icons" :key="icon.file" :spritemap="props.spritemap" :icon />
    </ul>
  </details>
</template>

<style lang="scss">
@use '../styles/api' as *;

.sprite-section {
  border-block-end: 1px solid var(--border);

  &:last-child {
    border-block-end: 0;
  }

  &__summary {
    display: flex;
    gap: rem-calc(8);
    align-items: center;
    padding: rem-calc(10 0);
    cursor: pointer;
    user-select: none;
    list-style: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  &__chevron {
    --ui-glyph-size: #{rem-calc(14)};

    color: var(--text-muted);

    @media (prefers-reduced-motion: no-preference) {
      transition: rotate 0.15s;
    }
  }

  &[open] &__chevron {
    rotate: 90deg;
  }

  &__name {
    font-weight: 600;
  }

  &__route {
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-mono);
    font-size: rem-calc(12);
    color: var(--text-muted);
    white-space: nowrap;
  }

  &__count {
    padding: rem-calc(0 7);
    margin-inline-start: auto;
    font-size: rem-calc(12);
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
    background: var(--bg-active);
    border-radius: var(--radius-full);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--icon-card-size, #{rem-calc(104)}), 1fr));
    gap: rem-calc(8);
    padding: rem-calc(0 0 12);
    margin: 0;
    list-style: none;
  }
}
</style>
