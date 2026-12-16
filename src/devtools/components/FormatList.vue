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
@use '../styles/api' as *;

.format-list {
  display: flex;
  flex-direction: column;

  &__table {
    width: 100%;
    border-collapse: collapse;
  }

  &__caption {
    padding: rem-calc(0 0 4);
    color: var(--text-muted);
    text-align: start;
  }

  &__head {
    padding: rem-calc(0 4 2);
    font-size: rem-calc(11);
    font-weight: 400;
    color: var(--text-muted);
    text-align: start;

    &--toggle {
      text-align: center;
    }
  }

  &__row {
    --format-list-row-background: transparent;
    --format-list-row-color: currentcolor;

    color: var(--format-list-row-color);
    background: var(--format-list-row-background);

    @media (hover: hover) {
      &:hover {
        --format-list-row-background: var(--bg-active);
      }
    }

    &.is-unused {
      --format-list-row-color: var(--text-muted);
    }
  }

  &__name {
    padding: rem-calc(0 4);
    font-weight: 400;
    text-align: start;
    white-space: nowrap;
  }

  &__toggle {
    padding: rem-calc(0 8);
    vertical-align: middle;
    text-align: center;
  }

  &__checkbox {
    display: block;
    margin: 0 auto;
  }

  &__order {
    display: flex;
    gap: rem-calc(2);
    justify-content: flex-end;
  }

  &__move {
    --ui-glyph-size: #{rem-calc(12)};
    --format-list-move-background: transparent;
    --format-list-move-color: var(--text-muted);

    display: grid;
    place-items: center;
    width: rem-calc(22);
    height: rem-calc(22);
    padding: 0;
    color: var(--format-list-move-color);
    cursor: pointer;
    background: var(--format-list-move-background);
    border: 0;
    border-radius: rem-calc(4);

    @media (hover: hover) {
      &:hover {
        --format-list-move-background: var(--bg-active);
        --format-list-move-color: var(--text);
      }
    }

    &:disabled {
      --format-list-move-background: transparent;
      --format-list-move-color: var(--text-muted);

      cursor: default;
      opacity: 0.3;
    }
  }

  &__move--up &__arrow {
    rotate: -90deg;
  }

  &__move--down &__arrow {
    rotate: 90deg;
  }

  &__reset {
    --format-list-reset-decoration: none;

    align-self: flex-start;
    padding: rem-calc(2 4);
    margin-block-start: rem-calc(4);
    font: inherit;
    color: var(--primary);
    text-decoration: var(--format-list-reset-decoration);
    cursor: pointer;
    background: none;
    border: 0;

    @media (hover: hover) {
      &:hover {
        --format-list-reset-decoration: underline;
      }
    }
  }
}
</style>
