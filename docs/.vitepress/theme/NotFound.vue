<script setup lang="ts">
import { VPButton } from 'vitepress/theme'

const tiles = [
  'violet',
  'gray',
  'mint',
  'gray',
  'hash',
  'gray',
  'coral',
  'missing',
  'yellow',
] as const
</script>

<template>
  <div class="NotFound">
    <div class="grid" aria-hidden="true">
      <template v-for="(tile, index) in tiles" :key="index">
        <span v-if="tile === 'missing'" class="cell missing" />
        <span v-else-if="tile === 'hash'" class="cell hash">
          <svg viewBox="104 110 112 100">
            <defs>
              <linearGradient id="not-found-hash" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0.35" stop-color="#3960ff" />
                <stop offset="1" stop-color="#7d54e8" />
              </linearGradient>
            </defs>
            <path
              fill="url(#not-found-hash)"
              d="M143 112H162L145 208H126Z M176 112H195L178 208H159Z M118 133H214L210 153H114Z M110 168H206L202 188H106Z"
            />
          </svg>
        </span>
        <span v-else class="cell sprite-tile" :class="tile === 'gray' ? undefined : `sprite-tile--${tile}`" />
      </template>
    </div>

    <h1 class="title">
      This page isn't in the spritemap
    </h1>
    <p class="text">
      Error 404. The link may be broken, or the page may have moved.
    </p>

    <div class="actions">
      <VPButton tag="a" size="medium" theme="brand" text="Back to home" href="/" />
      <VPButton tag="a" size="medium" theme="alt" text="Read the guide" href="/guide/" />
    </div>
  </div>
</template>

<style scoped>
.NotFound {
  padding: 64px 24px 96px;
  text-align: center;
}

@media (min-width: 768px) {
  .NotFound {
    padding: 96px 32px 168px;
  }
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, 56px);
  gap: 18px;
  justify-content: center;
  margin-bottom: 48px;
  transform: skewX(var(--sprite-skew));
}

.cell {
  display: block;
  height: 56px;
}

.cell.sprite-tile {
  transform: none;
}

.missing {
  border: 2px dashed var(--vp-c-text-3);
  border-radius: 6px;
}

.hash {
  display: grid;
  place-items: center;
}

.hash svg {
  width: 68px;
  transform: skewX(calc(var(--sprite-skew) * -1));
}

.title {
  margin: 0 auto;
  max-width: 20ch;
  font-size: 32px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.025em;
  text-wrap: balance;
}

.text {
  margin: 16px auto 0;
  max-width: 40ch;
  color: var(--vp-c-text-2);
  text-wrap: pretty;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-top: 32px;
}
</style>
