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
      <IconCard v-for="icon in props.icons" :key="icon.id" :spritemap="props.spritemap" :icon />
    </ul>
  </details>
</template>

<style lang="scss">
.sprite-section {
  border-bottom: 1px solid var(--border);

  &:last-child {
    border-bottom: 0;
  }

  &__summary {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 0;
    cursor: pointer;
    list-style: none;
    user-select: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  &__chevron {
    --ui-glyph-size: 14px;

    color: var(--text-muted);

    @media (prefers-reduced-motion: no-preference) {
      transition: rotate .15s;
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
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__count {
    margin-left: auto;
    padding: 0 7px;
    border-radius: 999px;
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--icon-card-size, 104px), 1fr));
    gap: 8px;
    margin: 0;
    padding: 0 0 12px;
    list-style: none;
  }
}
</style>
