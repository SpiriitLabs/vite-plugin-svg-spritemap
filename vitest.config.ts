import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const src = fileURLToPath(new URL('./packages/plugin/src', import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@',
        replacement: src,
      },
      {
        find: /^@core\/(.*)$/,
        replacement: resolve(src, 'core/$1'),
      },
      {
        find: /^@helpers\/(.*)$/,
        replacement: resolve(src, 'helpers/$1'),
      },
      {
        find: /^@plugins\/(.*)$/,
        replacement: resolve(src, 'plugins/$1'),
      },
    ],
  },
  test: {
    testTimeout: 15000,
    // browser and dev server launches in `beforeAll` exceed the 10s default
    hookTimeout: 15000,
    globalSetup: ['./packages/plugin/test/globalSetup.ts'],
    coverage: {
      include: ['packages/*/src/**'],
      exclude: [
        'packages/plugin/src/types.ts',
        'packages/plugin/src/client.d.ts',
        'packages/plugin/src/env.d.ts',
        'packages/plugin/src/events.d.ts',
        'packages/plugin/src/devtools/**',
      ],
      reporter: ['lcov', 'text'],
      thresholds: {
        100: true,
      },
    },
  },
})
