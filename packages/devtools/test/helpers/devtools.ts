import type {} from '@vitejs/devtools-kit'
import type { Locator, Page } from 'playwright'
import type { InlineConfig, Plugin, ViteDevServer } from 'vite'
import type { DevtoolsSpritemap } from '../../../plugin/src/helpers/devtoolsContract'
import { vi } from 'vitest'
import { pluginsOf } from '../../../plugin/test/helpers/plugin'
import { startDevServer } from '../../../plugin/test/helpers/server'

export type DevtoolsContext = Parameters<NonNullable<Plugin['devtools']>['setup']>[0]

/** The part of a Vite DevTools context the plugin uses: the dock it registers, and the settings it saves */
export function fakeContext() {
  const settings = new Map<string, unknown>()
  const store = {
    get: async (key: string) => settings.get(key),
    set: async (key: string, value: unknown) => {
      settings.set(key, value)
    },
  }
  const update = vi.fn()
  const register = vi.fn(() => ({ update }))
  return {
    ctx: {
      docks: { register },
      scope: () => ({
        settings: { global: store, project: store },
      }),
    } as unknown as DevtoolsContext,
    settings,
    register,
    update,
  }
}

/** One after the other, as Vite DevTools does */
export async function setupDevtools(plugins: readonly Plugin[], ctx = fakeContext().ctx): Promise<void> {
  for (const plugin of plugins)
    await plugin.devtools!.setup(ctx)
}

export interface Panel {
  server: ViteDevServer
  /** Where the panel is served, with its trailing slash */
  url: string
  /** Every devtools plugin instance, not set up yet */
  plugins: Plugin[]
}

export async function startPanel(config: InlineConfig): Promise<Panel> {
  const { server, url } = await startDevServer({
    logLevel: 'silent',
    ...config,
  })
  return {
    server,
    url: `${url}/__vite-plugin-svg-spritemap/`,
    plugins: pluginsOf(server.config.plugins, 'devtools'),
  }
}

export async function fetchSpritemaps(panelUrl: string): Promise<DevtoolsSpritemap[]> {
  return (await fetch(`${panelUrl}api`)).json()
}

/** The `.{block}` element whose `.{block}__name` reads `name` exactly */
export function byName(page: Page, block: string, name: string): Locator {
  return page.locator(`.${block}`).filter({
    has: page.locator(`.${block}__name`, {
      hasText: new RegExp(`^${name}$`),
    }),
  })
}
