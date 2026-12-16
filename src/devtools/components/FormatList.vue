<script setup lang="ts">
import type { CopyFormat } from '../types'
import { nextTick } from 'vue'
import { useFormats } from '../composables/formats'
import { FORMATS } from '../utils/formats'
import UiGlyph from './ui/UiGlyph.vue'

const {
  offered,
  customized,
  inCopyAs,
  inDetails,
  canHideFromCopyAs,
  toggleCopyAs,
  toggleDetails,
  move,
  reset,
} = useFormats()

function isUnused(format: CopyFormat): boolean {
  return !inDetails(format) && !inCopyAs(format)
}

async function moveFrom(event: MouseEvent, format: CopyFormat, offset: -1 | 1): Promise<void> {
  const button = event.currentTarget as HTMLButtonElement
  move(format, offset)
  // Moving the row in the DOM drops the focus, and the button may now be disabled at an end
  await nextTick()
  const target = button.disabled
    ? button.parentElement?.querySelector<HTMLButtonElement>('.format-list__move:not(:disabled)')
    : button
  target?.focus()
}
</script>

<template>
  <div class="format-list">
    <table class="format-list__table">
      <caption class="format-list__caption">
        Copy formats
      </caption>
      <thead>
        <tr>
          <th class="format-list__head" scope="col">
            Format
          </th>
          <th class="format-list__head format-list__head--toggle" scope="col">
            Copy as
          </th>
          <th class="format-list__head format-list__head--toggle" scope="col">
            Details
          </th>
          <th class="format-list__head" scope="col">
            <span class="visually-hidden">Order</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(format, index) in offered"
          :key="format"
          class="format-list__row"
          :class="{ 'is-unused': isUnused(format) }"
        >
          <th class="format-list__name" scope="row">
            {{ FORMATS[format] }}
          </th>
          <td class="format-list__toggle">
            <input
              class="format-list__checkbox"
              type="checkbox"
              :checked="inCopyAs(format)"
              :disabled="!canHideFromCopyAs(format)"
              :aria-label="`${FORMATS[format]} in Copy as`"
              :title="canHideFromCopyAs(format) ? undefined : 'Copy as keeps one format'"
              @change="toggleCopyAs(format)"
            >
          </td>
          <td class="format-list__toggle">
            <input
              class="format-list__checkbox"
              type="checkbox"
              :checked="inDetails(format)"
              :aria-label="`${FORMATS[format]} in the details`"
              @change="toggleDetails(format)"
            >
          </td>
          <td class="format-list__order">
            <button
              class="format-list__move format-list__move--up"
              type="button"
              :disabled="index === 0"
              :aria-label="`Move ${FORMATS[format]} up`"
              @click="moveFrom($event, format, -1)"
            >
              <UiGlyph class="format-list__arrow" name="chevron" />
            </button>
            <button
              class="format-list__move format-list__move--down"
              type="button"
              :disabled="index === offered.length - 1"
              :aria-label="`Move ${FORMATS[format]} down`"
              @click="moveFrom($event, format, 1)"
            >
              <UiGlyph class="format-list__arrow" name="chevron" />
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <button v-if="customized" class="format-list__reset" type="button" @click="reset">
      Reset formats
    </button>
  </div>
</template>

<style lang="scss">
.format-list {
  display: flex;
  flex-direction: column;

  &__table {
    width: 100%;
    border-collapse: collapse;
  }

  &__caption {
    padding: 0 0 4px;
    color: var(--text-muted);
    text-align: left;
  }

  &__head {
    padding: 0 4px 2px;
    color: var(--text-muted);
    font-size: 11px;
    font-weight: normal;
    text-align: left;

    &--toggle {
      text-align: center;
    }
  }

  &__row {
    &:hover {
      background: var(--bg-active);
    }

    &.is-unused {
      color: var(--text-muted);
    }
  }

  &__name {
    padding: 0 4px;
    font-weight: normal;
    text-align: left;
    white-space: nowrap;
  }

  &__toggle {
    padding: 0 8px;
    text-align: center;
    vertical-align: middle;
  }

  &__checkbox {
    display: block;
    margin: 0 auto;
  }

  &__order {
    display: flex;
    justify-content: flex-end;
    gap: 2px;
  }

  &__move {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    --ui-glyph-size: 12px;

    &:hover:not(:disabled) {
      background: var(--bg-active);
      color: var(--text);
    }

    &:disabled {
      opacity: .3;
      cursor: default;
    }
  }

  &__move--up &__arrow {
    rotate: -90deg;
  }

  &__move--down &__arrow {
    rotate: 90deg;
  }

  &__reset {
    align-self: flex-start;
    margin-top: 4px;
    padding: 2px 4px;
    border: 0;
    background: none;
    color: var(--primary);
    font: inherit;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
