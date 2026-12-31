<script setup lang="ts">
import { useElementSize, useEventListener } from '@vueuse/core'
import { computed, ref, useTemplateRef } from 'vue'
import IconDetails from './components/IconDetails.vue'
import PanelResizer from './components/PanelResizer.vue'
import PanelToolbar from './components/PanelToolbar.vue'
import SpriteSection from './components/SpriteSection.vue'
import UiToast from './components/ui/UiToast.vue'
import { useDetailsWidth } from './composables/details-width'
import { DETAILS_ID, useSelection } from './composables/selection'
import { useSettings } from './composables/settings'
import { useSpritemaps } from './composables/spritemaps'
import { useToast } from './composables/toast'
import { plural } from './utils/formats'
import { navigationTarget } from './utils/grid-navigation'

/** The fields a key types in: a radio, a checkbox or a color picker keeps the focus, but takes no text */
const TEXT_FIELDS = 'textarea, input:not([type="radio"], [type="checkbox"], [type="color"])'

const { spritemaps, loaded, failed } = useSpritemaps()
const { settings, loaded: settingsLoaded } = useSettings()
const { current, close } = useSelection()
const { message, failed: toastFailed, repeated: toastRepeated } = useToast()

const toolbar = useTemplateRef('toolbar')
const list = useTemplateRef('list')
const details = useTemplateRef('details')

const query = ref('')
const resizing = ref(false)

const needle = computed(() => query.value.trim().toLowerCase())

const sections = computed(() => spritemaps.value.map(spritemap => ({
  spritemap,
  icons: needle.value === ''
    ? spritemap.icons
    : spritemap.icons.filter(icon => icon.id.toLowerCase().includes(needle.value)),
})))

const total = computed(() => spritemaps.value.reduce((count, spritemap) => count + spritemap.icons.length, 0))
const visible = computed(() => sections.value.reduce((count, section) => count + section.icons.length, 0))

const summary = computed(() => {
  if (!loaded.value)
    return ''
  const icons = needle.value === ''
    ? plural(total.value, 'icon')
    : `${visible.value} of ${plural(total.value, 'icon')}`
  return `${icons} · ${plural(spritemaps.value.length, 'spritemap')}`
})

const emptyMessage = computed(() => {
  if (failed.value)
    return 'Could not reach the dev server.'
  if (!loaded.value || visible.value > 0)
    return ''
  return total.value === 0
    ? 'No icon yet: the spritemap pattern matches no svg file.'
    : `No icon matches “${query.value.trim()}”.`
})

const { height: toolbarHeight } = useElementSize(() => toolbar.value?.$el, undefined, { box: 'border-box' })
const { min, max, width, current: detailsWidth, resize, reset } = useDetailsWidth(details)

// Read by the parts that sit under the sticky toolbar, and by the details column
const customProperties = computed(() => ({
  '--toolbar-height': toolbarHeight.value > 0
    ? `${toolbarHeight.value}px`
    : undefined,
  '--details-width': width.value == null
    ? undefined
    : `${width.value}px`,
}))

function cards(): HTMLElement[] {
  return [
    ...(list.value?.querySelectorAll<HTMLElement>('.icon-card__button') ?? []),
  ]
}

function focusCard(card: HTMLElement | undefined): void {
  card?.focus()
  card?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function moveFocus(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
    return

  // Only from a card itself: its copy button keeps the keys to itself
  const origin = event.composedPath()[0]
  const all = cards()
  if (!(origin instanceof HTMLElement) || !all.includes(origin))
    return

  // Without a card that way, the key is left to scroll the page
  const target = navigationTarget(all, origin, event.key)
  if (target) {
    event.preventDefault()
    focusCard(target)
  }
}

useEventListener(document, 'keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey)
    return

  const typing = event.target instanceof Element && event.target.matches(TEXT_FIELDS)
  if (event.key === '/' && !typing) {
    event.preventDefault()
    toolbar.value?.focusSearch()
  }
  // An open popover takes the Escape for itself
  else if (event.key === 'Escape' && current.value && !document.querySelector(':popover-open')) {
    close()
  }
})
</script>

<template>
  <div
    v-if="settingsLoaded"
    class="panel"
    :class="{
      'panel--small': settings.size === 's',
      'panel--large': settings.size === 'l',
      'is-details-open': current,
      'is-resizing': resizing,
    }"
    :style="customProperties"
  >
    <PanelToolbar
      ref="toolbar"
      v-model:query="query"
      class="panel__toolbar"
      :summary
      @leave="focusCard(cards().find(card => card.checkVisibility()))"
    />

    <div class="panel__layout">
      <div class="panel__content">
        <main ref="list" class="panel__list" :aria-busy="!loaded" @keydown="moveFocus">
          <SpriteSection
            v-for="section in sections"
            v-show="needle === '' || section.icons.length > 0"
            :key="section.spritemap.id"
            :spritemap="section.spritemap"
            :icons="section.icons"
            :query="needle"
          />
        </main>

        <p v-if="emptyMessage" class="panel__empty">
          {{ emptyMessage }}
        </p>
      </div>

      <PanelResizer
        v-model:resizing="resizing"
        class="panel__resizer"
        :controls="DETAILS_ID"
        :min
        :max
        :now="detailsWidth"
        @resize="resize"
        @reset="reset"
      />

      <IconDetails ref="details" class="panel__details" />
    </div>

    <UiToast class="panel__toast" :message :failed="toastFailed" :repeated="toastRepeated" />
  </div>
</template>

<style lang="scss">
@use 'styles/api' as *;

.panel {
  --icon-card-size: #{rem-calc(104)};
  --icon-preview-size: #{rem-calc(72)};
  --panel-sticky-top: var(--toolbar-height, #{rem-calc(45)});

  &--small {
    --icon-card-size: #{rem-calc(80)};
    --icon-preview-size: #{rem-calc(56)};
  }

  &--large {
    --icon-card-size: #{rem-calc(152)};
    --icon-preview-size: #{rem-calc(112)};
  }

  &.is-resizing {
    cursor: col-resize;
    user-select: none;
  }

  &__toolbar {
    position: sticky;
    inset-block-start: 0;
    z-index: var(--z-index-sticky);
  }

  &__layout {
    display: flex;
    align-items: flex-start;
  }

  &__content {
    flex: 1;
    min-width: 0;
  }

  &__list {
    padding: rem-calc(4 12 24);
  }

  &__empty {
    margin: rem-calc(48 12);
    color: var(--text-muted);
    text-align: center;
  }

  // Straddles the border of the details, which it sits over
  &__resizer {
    position: sticky;
    inset-block-start: var(--panel-sticky-top);
    z-index: var(--z-index-sticky);
    display: none;
    flex: none;
    height: calc(100vh - var(--panel-sticky-top));
    margin-inline: rem-calc(-4 -5);
  }

  // A narrow frame shows the details as a sheet at the bottom, over the cards
  &__details {
    position: fixed;
    inset: auto 0 0;
    z-index: var(--z-index-sheet);
    max-height: 60vh;
  }

  &__toast {
    position: fixed;
    inset-block-end: rem-calc(16);
    left: 50%;
    max-width: calc(100% - #{rem-calc(32)});
  }

  @include breakpoint(medium down) {
    // The sheet floats over the cards, so it only shows while an icon is open
    &:not(.is-details-open) &__details {
      display: none;
    }

    // Lets the last cards scroll clear of the sheet
    &.is-details-open &__list {
      padding-block-end: 60vh;
    }

    &.is-details-open &__toast {
      inset-block: calc(var(--panel-sticky-top) + #{rem-calc(8)}) auto;
    }
  }

  // Always there on a wide frame, so opening an icon never re-flows the grid
  @include breakpoint(large) {
    &__resizer {
      display: block;
    }

    &__details {
      position: sticky;
      inset: var(--panel-sticky-top) auto auto;
      z-index: auto;
      flex: none;
      width: var(--details-width, clamp(#{rem-calc(240)}, 34%, #{rem-calc(320)}));
      height: calc(100vh - var(--panel-sticky-top));
      max-height: none;
    }
  }
}
</style>
